<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

require_once __DIR__.'/SeoInventory.php';
require_once __DIR__.'/SeoSearchConsole.php';
require_once __DIR__.'/SeoIndexInspection.php';
require_once __DIR__.'/SeoInternalLinks.php';

/** Shared inventory enrichment for the visible table and its export. */
function seo_list_enrich(array $inventory,?array $linkSnapshot,array $incomingLinks,bool $showGsc,?array $gsc,?array $indexCache): array {
    foreach ($inventory as &$row) {
        $row['link_notes']=array_merge(
            seo_link_notes(seo_link_page_results($linkSnapshot,$row['path'])),
            seo_link_incoming_notes($incomingLinks[$row['path']]??null)
        );
        if ($showGsc) {
            $row['gsc']=$gsc['rows'][$row['path']]??null;
            $row['gsc_previous']=$gsc['previous']['rows'][$row['path']]??null;
            $row['index_inspection']=$indexCache['rows'][$row['path']]??null;
            $row['index_status']=seo_index_status($row['index_inspection']);
        }
    }
    unset($row);
    return $inventory;
}
/** Untrusted HTML text must not become a spreadsheet formula. */
function seo_csv_text(mixed $value): string {
    $s=(string)($value??'');
    return preg_match('/^(?:[\p{Z}\p{C}\s]*[=+\-@]|[\t\r\n])/u',$s)===1?"'".$s:$s;
}
function seo_csv_metric(?array $row,string $key): string {
    if ($row===null||!isset($row[$key])) return '';
    if (in_array($key,['ctr','position'],true)&&(float)($row['impressions']??0)<=0) return '';
    // Only validated numeric metrics; keep them numeric and locale independent.
    return $key==='ctr'?(string)((float)$row[$key]*100):(string)$row[$key];
}
function write_seo_pages_csv($stream,array $rows,bool $showGsc,?array $gsc): void {
    $header=['Page URL','Category','Meta title','Title characters','Meta description','Description characters'];
    if ($showGsc) {
        $header=array_merge($header,['Period from','Period to','Previous from','Previous to']);
        foreach (['Clicks','Impressions','CTR (%)','Avg. position'] as $label) {
            $header[]=$label;$header[]='Previous '.$label;
        }
        $header=array_merge($header,['Google index status','Index checked (UTC)']);
    }
    $header[]='Notes';
    fwrite($stream,"\xEF\xBB\xBF");
    fputcsv($stream,$header,',','"','');
    foreach ($rows as $row) {
        $read=$row['error']===null;
        $title=$read?implode(' | ',$row['title']):'';
        $description=$read?implode(' | ',$row['description']):'';
        $values=[SEO_PUBLIC_ORIGIN.$row['path'],seo_csv_text(seo_category_label($row['category'])),
            seo_csv_text($title),$read&&count($row['title'])===1?(string)seo_preview_length($row['title'][0]):'',
            seo_csv_text($description),$read&&count($row['description'])===1?(string)seo_preview_length($row['description'][0]):''];
        if ($showGsc) {
            $values=array_merge($values,[$gsc['from']??'',$gsc['to']??'',$gsc['previous']['from']??'',$gsc['previous']['to']??'']);
            foreach (['clicks','impressions','ctr','position'] as $metric) {
                $values[]=seo_csv_metric($row['gsc']??null,$metric);
                $values[]=seo_csv_metric($row['gsc_previous']??null,$metric);
            }
            $values[]=seo_index_labels()[$row['index_status']??'unchecked'];
            $values[]=isset($row['index_inspection']['checked_at'])?gmdate('Y-m-d H:i:s',$row['index_inspection']['checked_at']):'';
        }
        $notes=seo_list_notes($row);
        $values[]=seo_csv_text(implode(' | ',array_map(static fn($n)=>$n['label'].': '.$n['message'],$notes)));
        fputcsv($stream,$values,',','"','');
    }
}
/** Export all matching rows, never only the current pagination slice. */
function export_seo_pages_csv(array $user,array $query): never {
    require_permission($user,'seo');
    $private=dirname(__DIR__);$root=seo_webroot();$paths=seo_sitemap_paths($root);
    $showGsc=seo_gsc_allowed($user);$days=seo_gsc_days($query['gsc_days']??28);$gsc=null;$indexCache=null;
    if ($showGsc) {
        try {
            $property=seo_gsc_property($private);
            if ($property!==null) {
                $gsc=seo_gsc_cache_read($private,$days,$property);
                $indexCache=seo_index_cache_read($private);
            }
        } catch (\Throwable $e) { $gsc=null;$indexCache=null; }
    }
    $filters=seo_list_filters($query,seo_categories($paths),$showGsc);
    if ($showGsc) $filters['index_status']=seo_index_filter($query['index_status']??null);
    $linkSnapshot=seo_link_cache_read($private,$paths,seo_published_commit($private));
    $rows=seo_list_matches(seo_list_enrich(seo_inventory($root,$paths),$linkSnapshot,
        seo_link_incoming($linkSnapshot,$paths),$showGsc,$gsc,$indexCache),$filters);
    audit_best_effort((int)$user['id'],'export','seo',null,['records'=>count($rows)]);
    session_write_close();
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="seo-pages-'.gmdate('Y-m-d').'.csv"');
    header('Cache-Control: private, no-store, max-age=0');
    $stream=fopen('php://output','wb');
    if ($stream===false) throw new RuntimeException('CSV export unavailable.');
    write_seo_pages_csv($stream,$rows,$showGsc,$gsc);
    fclose($stream);exit;
}
