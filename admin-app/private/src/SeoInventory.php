<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

const SEO_PUBLIC_ORIGIN = 'https://www.israel-taxi.com';
const SEO_HTML_LIMIT = 4_000_000;
const SEO_SITEMAP_LIMIT = 1_000_000;

function seo_webroot(): string { return dirname(__DIR__,2).'/public_html'; }

function seo_page_path(string $path): bool {
    if (strlen($path)>500 || !preg_match('~^/(?:[A-Za-z0-9_-]+/)*$~D',$path)) return false;
    $first=strtolower(explode('/',trim($path,'/'))[0]);
    return !in_array($first,['admin','api','assets','images','fonts','data','maps','widgets','private-admin','wp-admin','wp-includes','wp-content'],true);
}

/** Read bounded regular files only, inside the exact public directory; reject symlink traversal. */
function seo_read_file(string $root,string $relative,int $limit,bool $html=false): string {
    $realRoot=realpath($root);
    if ($realRoot===false || is_link($root) || !is_dir($root)) throw new RuntimeException('The published website directory is unavailable.');
    $file=$root.'/'.$relative;
    $real=realpath($file);
    if ($real===false || $real!==$realRoot.'/'.$relative || is_link($file) || !is_file($file) || !is_readable($file)) {
        throw new RuntimeException('The published file is missing or unreadable.');
    }
    $handle=@fopen($file,'rb');
    if (!$handle) throw new RuntimeException('The published file could not be opened.');
    try { $data=stream_get_contents($handle,$limit+1); }
    finally { fclose($handle); }
    if (!is_string($data)) throw new RuntimeException('The published file could not be read.');
    if ($data==='') throw new RuntimeException('The published file is empty.');
    if (strlen($data)>$limit) throw new RuntimeException('The published file exceeds the safe reading limit.');
    if (!$html && str_contains($data,"\0")) throw new RuntimeException('The published file contains unexpected NULL bytes.');
    return $data;
}

/** Published sitemap, not the proposal registry or an assumed page count. */
function seo_sitemap_paths(string $root): array {
    if (!class_exists(\DOMDocument::class)) throw new RuntimeException('The PHP DOM extension is required for the SEO inventory.');
    $xml=seo_read_file($root,'sitemap.xml',SEO_SITEMAP_LIMIT);
    if (preg_match('/<!DOCTYPE|<!ENTITY/i',$xml)) throw new RuntimeException('Unsupported sitemap declaration.');
    $doc=new \DOMDocument();
    $old=libxml_use_internal_errors(true);
    try { $ok=$doc->loadXML($xml,LIBXML_NONET); }
    finally { libxml_clear_errors();libxml_use_internal_errors($old); }
    if (!$ok || $doc->documentElement?->localName!=='urlset' || $doc->documentElement?->namespaceURI!=='http://www.sitemaps.org/schemas/sitemap/0.9') {
        throw new RuntimeException('The published sitemap could not be parsed.');
    }
    $xp=new \DOMXPath($doc);
    $xp->registerNamespace('s','http://www.sitemaps.org/schemas/sitemap/0.9');
    $urls=$xp->query('/s:urlset/s:url');
    if ($urls===false || $urls->length<1 || $urls->length>5000) throw new RuntimeException('The published sitemap has an unsupported page count.');
    $paths=[];
    foreach ($urls as $url) {
        $nodes=$xp->query('./s:loc',$url);
        if ($nodes===false || $nodes->length!==1) throw new RuntimeException('A sitemap entry has an invalid location.');
        $loc=trim($nodes->item(0)->textContent);
        if (!str_starts_with($loc,SEO_PUBLIC_ORIGIN.'/')) throw new RuntimeException('The sitemap contains a noncanonical website URL.');
        $path=substr($loc,strlen(SEO_PUBLIC_ORIGIN));
        if (!seo_page_path($path) || isset($paths[$path])) throw new RuntimeException('The sitemap contains an unsupported or duplicate page path.');
        $paths[$path]=true;
    }
    $result=array_keys($paths);sort($result,SORT_STRING);
    return $result;
}

function seo_text(string $value): string {
    return trim(preg_replace('/\s+/u',' ',$value)??$value);
}
function seo_node_text(\DOMXPath $xp,string $query): array {
    $values=[];
    foreach ($xp->query($query) as $node) $values[]=seo_text($node->textContent);
    return $values;
}
function seo_attr_values(\DOMXPath $xp,string $query,string $attribute): array {
    $values=[];
    foreach ($xp->query($query) as $node) {
        if ($node instanceof \DOMElement && $node->hasAttribute($attribute)) $values[]=trim($node->getAttribute($attribute));
    }
    return $values;
}
function seo_schema_types(mixed $node,array &$types): void {
    if (!is_array($node)) return;
    if (isset($node['@type'])) {
        foreach (is_array($node['@type'])?$node['@type']:[$node['@type']] as $type) {
            if (is_string($type) && strlen($type)<=200 && trim($type)!=='') $types[$type]=true;
        }
    }
    foreach ($node as $value) if (is_array($value)) seo_schema_types($value,$types);
}

/** Mask router hydration separators in the parser copy only; never modify published bytes. */
function seo_html_parser_copy(string $html): string {
    if (!str_contains($html,"\0")) return $html;
    // TanStack SSR serializes route match IDs with literal NUL separators.
    // Only the recognized inline hydration script is irrelevant to SEO extraction.
    $copy=preg_replace_callback('~(<script\b[^>]*>)(.*?)(</script\s*>)~is',static function(array $m): string {
        if (!str_contains($m[2],"\0") || !str_contains($m[2],'$R["tsr"]') ||
            !str_contains($m[2],'$_TSR.e()') || stripos($m[1],'application/ld+json')!==false) return $m[0];
        return $m[1].str_replace("\0"," ",$m[2]).$m[3];
    },$html);
    if (!is_string($copy) || str_contains($copy,"\0")) {
        throw new RuntimeException('The published HTML contains NULL bytes outside recognized router hydration data.');
    }
    return $copy;
}

/** Extract actual static HTML metadata. Never execute or emit source markup. */
function seo_parse_html(string $html,bool $summaryOnly=false): array {
    if (!class_exists(\DOMDocument::class)) throw new RuntimeException('The PHP DOM extension is required for the SEO inventory.');
    $html=seo_html_parser_copy($html);
    $doc=new \DOMDocument('1.0','UTF-8');
    $old=libxml_use_internal_errors(true);
    try { $ok=$doc->loadHTML('<?xml encoding="UTF-8">'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING); }
    finally { libxml_clear_errors();libxml_use_internal_errors($old); }
    if (!$ok || !$doc->getElementsByTagName('html')->length || !$doc->getElementsByTagName('head')->length) {
        throw new RuntimeException('The published HTML could not be parsed.');
    }
    $xp=new \DOMXPath($doc);
    $lower=fn($attr)=>"translate(@".$attr.", 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')";
    $meta=fn($attr,$key)=>seo_attr_values($xp,'/html/head/meta['.$lower($attr)."='".$key."']",'content');
    $canonical=seo_attr_values($xp,"/html/head/link[contains(concat(' ',normalize-space(".$lower('rel')."),' '),' canonical ')]",'href');
    if ($summaryOnly) return [
        'title'=>seo_node_text($xp,'/html/head/title'),
        'description'=>$meta('name','description'),
        'robots'=>$meta('name','robots'),
        'googlebot'=>$meta('name','googlebot'),
        'og_image'=>$meta('property','og:image'),
        'canonical'=>$canonical,
    ];
    $types=[];$schemaCount=0;$schemaInvalid=0;
    foreach ($xp->query("//script[".$lower('type')."='application/ld+json']") as $script) {
        $schemaCount++;
        try {
            $decoded=json_decode($script->textContent,true,128,JSON_THROW_ON_ERROR);
            if (!is_array($decoded)) { $schemaInvalid++;continue; }
            seo_schema_types($decoded,$types);
        } catch (\JsonException $e) { $schemaInvalid++; }
    }
    $schemaTypes=array_keys($types);sort($schemaTypes,SORT_STRING);
    return [
        'title'=>seo_node_text($xp,'/html/head/title'),
        'description'=>$meta('name','description'),
        'robots'=>$meta('name','robots'),
        'googlebot'=>$meta('name','googlebot'),
        'canonical'=>$canonical,
        'og_title'=>$meta('property','og:title'),
        'og_description'=>$meta('property','og:description'),
        'og_image'=>$meta('property','og:image'),
        'og_url'=>$meta('property','og:url'),
        'og_type'=>$meta('property','og:type'),
        'twitter_card'=>$meta('name','twitter:card'),
        'h1'=>seo_node_text($xp,'/html/body//h1'),
        'schema_types'=>$schemaTypes,'schema_count'=>$schemaCount,'schema_invalid'=>$schemaInvalid,
    ];
}

function seo_published_page(string $root,string $path,array $paths): array {
    if (!seo_page_path($path) || !in_array($path,$paths,true)) throw new RuntimeException('Select a page from the published sitemap.');
    $relative=ltrim($path,'/').'index.html';
    return seo_parse_html(seo_read_file($root,$relative,SEO_HTML_LIMIT,true));
}


/** Categories are inferred from the actual sitemap path, never maintained as a second URL registry. */
function seo_category(string $path): string {
    if ($path==='/') return 'home';
    $first=explode('/',trim($path,'/'))[0];
    return match($first) {
        'privacy-policy','terms-of-use'=>'legal',
        'about-me'=>'about',
        default=>$first,
    };
}
function seo_category_label(string $category): string {
    return match($category) {
        'home'=>'Homepage','legal'=>'Legal pages','about'=>'About me',
        'airport-transfers'=>'Airport transfers','private-driver-in-israel'=>'Private driver',
        'shore-excursions'=>'Shore excursions','travel-blog'=>'Travel blog',
        'car-rental'=>'Car rental',
        default=>ucwords(str_replace('-',' ',$category)),
    };
}
function seo_categories(array $paths): array {
    $categories=[];
    foreach ($paths as $path) { $key=seo_category($path);$categories[$key]=seo_category_label($key); }
    natcasesort($categories);return $categories;
}
function seo_has_value(array $values): bool {
    foreach ($values as $value) if (trim($value)!=='') return true;
    return false;
}
function seo_has_noindex(array $values): bool {
    foreach ($values as $value) if (preg_match('/(?:^|[\s,;:])(?:noindex|none)(?:$|[\s,;])/i',$value)) return true;
    return false;
}
/** Read each local page once per list request; retain only small metadata arrays. No persistent cache. */
function seo_inventory(string $root,array $paths): array {
    $rows=[];$bytes=0;$deadline=microtime(true)+8.0;
    foreach ($paths as $path) {
        $row=['path'=>$path,'category'=>seo_category($path),'title'=>[],'description'=>[],'robots'=>[],'googlebot'=>[],'og_image'=>[],'canonical'=>[],'error'=>null];
        if (!seo_page_path($path)) { $row['error']='Unsupported page path.'; }
        elseif ($bytes>=96_000_000 || microtime(true)>$deadline) { $row['error']='Not read: request scan limit reached.'; }
        else {
            try {
                $html=seo_read_file($root,ltrim($path,'/').'index.html',min(SEO_HTML_LIMIT,96_000_000-$bytes),true);
                $bytes+=strlen($html);
                $row=array_replace($row,seo_parse_html($html,true));
                unset($html);
            } catch (RuntimeException $e) { $row['error']=$e->getMessage(); }
        }
        $rows[]=$row;
    }
    return seo_list_cross_page_notes($rows);
}
function seo_inventory_counts(array $rows): array {
    $counts=['total'=>count($rows),'read'=>0,'missing'=>0,'noindex'=>0,'unread'=>0];
    foreach ($rows as $row) {
        if ($row['error']!==null) { $counts['unread']++;continue; }
        $counts['read']++;
        if (!seo_has_value($row['title']) || !seo_has_value($row['description'])) $counts['missing']++;
        if (seo_has_noindex(array_merge($row['robots'],$row['googlebot']))) $counts['noindex']++;
    }
    return $counts;
}
/** Editorial length guidance, not a search ranking or indexing test. */
function seo_list_length_state(string $key,string $value): string {
    [$min,$max]=$key==='title'?[50,60]:[120,160];
    $length=seo_preview_length($value);
    if (trim($value)==='') return 'missing';
    return $length<$min?'short':($length>$max?'long':'within');
}
/** Compare only unambiguous, nonempty values across successfully read sitemap pages. */
function seo_list_duplicate_key(array $values): ?string {
    if (count($values)!==1 || trim($values[0])==='') return null;
    $value=seo_text($values[0]);
    return hash('sha256',function_exists('mb_strtolower')?mb_strtolower($value,'UTF-8'):strtolower($value));
}
function seo_list_cross_page_notes(array $rows): array {
    $groups=['title'=>[],'description'=>[]];
    foreach ($rows as $row) {
        if ($row['error']!==null) continue;
        foreach ($groups as $key=>$_) {
            $hash=seo_list_duplicate_key($row[$key]);
            if ($hash!==null) $groups[$key][$hash][]=$row['path'];
        }
    }
    foreach ($rows as &$row) {
        $row['cross_page_notes']=[];
        if ($row['error']!==null) continue;
        foreach (['title'=>'Title','description'=>'Description'] as $key=>$label) {
            $hash=seo_list_duplicate_key($row[$key]);
            if ($hash===null || count($groups[$key][$hash]??[])<2) continue;
            $total=count($groups[$key][$hash])-1;
            $other=array_slice(array_values(array_filter(array_slice($groups[$key][$hash],0,21),static fn($path)=>$path!==$row['path'])),0,20);
            if (!$other) continue;
            $row['cross_page_notes'][]=['code'=>$key.'_shared','severity'=>'warning','label'=>$label.' shared','message'=>$label.' also used on '.$total.' other sitemap page(s): '.implode(', ',array_slice($other,0,5)).($total>5?' …':''),'related_paths'=>$other,'related_total'=>$total];
        }
    }
    unset($row);
    return $rows;
}
function seo_list_status_options(): array {
    return [''=>'All pages','issues'=>'Any issue','ok'=>'No detected issues','title_length'=>'Title length','description_length'=>'Description length','missing'=>'Missing metadata','duplicate'=>'Duplicate metadata','canonical'=>'Canonical issues','link_broken'=>'Broken internal links','link_redirect'=>'Redirected internal links','link_unverified'=>'Unverified internal links','link_unchecked'=>'Pending link checks','link_orphan'=>'No incoming internal links','noindex'=>'Noindex','unread'=>'Unreadable pages'];
}
function seo_list_notes(array $row): array {
    if ($row['error']!==null) return [['code'=>'unread','severity'=>'error','label'=>'Unread','message'=>$row['error']]];
    $notes=[];
    if (seo_has_noindex(array_merge($row['robots'],$row['googlebot']))) $notes[]=['code'=>'noindex','severity'=>'error','label'=>'Noindex','message'=>'Noindex directive in HTML (not Google indexing status).'];
    foreach (['title'=>'Title','description'=>'Description'] as $key=>$label) {
        $values=$row[$key];
        if (!seo_has_value($values)) $notes[]=['code'=>$key.'_missing','severity'=>'error','label'=>$label.' missing','message'=>$label.' is absent or empty.'];
        if (count($values)>1) $notes[]=['code'=>$key.'_multiple','severity'=>'error','label'=>$label.' duplicate','message'=>'Multiple '.$label.' tags.'];
        if (count($values)===1 && seo_has_value($values) && seo_list_length_state($key,$values[0])!=='within') {
            $state=seo_list_length_state($key,$values[0]);
            $notes[]=['code'=>$key.'_length','severity'=>'warning','label'=>$label.' '.$state,'message'=>$label.' is outside the suggested character range.'];
        }
    }
    $canonical=$row['canonical']??[];
    if (!seo_has_value($canonical)) $notes[]=['code'=>'canonical_missing','severity'=>'error','label'=>'Canonical missing','message'=>'Canonical link absent or empty.'];
    if (count($canonical)>1) $notes[]=['code'=>'canonical_multiple','severity'=>'error','label'=>'Canonical duplicate','message'=>'Multiple canonical links.'];
    if (count($canonical)===1 && seo_has_value($canonical) && $canonical[0]!==SEO_PUBLIC_ORIGIN.$row['path']) $notes[]=['code'=>'canonical_mismatch','severity'=>'warning','label'=>'Canonical differs','message'=>'Expected '.SEO_PUBLIC_ORIGIN.$row['path'].'; found '.$canonical[0]];
    return array_merge($notes,$row['cross_page_notes']??[],$row['link_notes']??[]);
}
function seo_list_status_matches(array $row,string $status): bool {
    if ($status==='') return true;
    $codes=array_column(seo_list_notes($row),'code');
    return match($status) {
        'issues'=>count($codes)>0,
        'ok'=>!$codes,
        'title_length','description_length','noindex','unread','link_broken','link_redirect','link_unverified','link_unchecked','link_orphan'=>in_array($status,$codes,true),
        'missing'=>count(array_intersect($codes,['title_missing','description_missing']))>0,
        'duplicate'=>count(array_intersect($codes,['title_multiple','description_multiple','title_shared','description_shared']))>0,
        'canonical'=>count(array_intersect($codes,['canonical_missing','canonical_multiple','canonical_mismatch']))>0,
        default=>true,
    };
}
function seo_list_filters(array $query,array $categories,bool $showGsc=false): array {
    $q=is_string($query['q']??null)?trim($query['q']):'';
    $q=function_exists('mb_substr')?mb_substr($q,0,200,'UTF-8'):substr($q,0,200);
    $category=is_string($query['category']??null)&&isset($categories[$query['category']])?$query['category']:'';
    $sorts=['path','title','description'];
    if ($showGsc) $sorts=array_merge($sorts,['gsc_clicks','gsc_impressions','gsc_ctr','gsc_position']);
    $sort=in_array($query['sort']??null,$sorts,true)?$query['sort']:'path';
    $dir=($query['dir']??null)==='desc'?'desc':'asc';
    $size=filter_var($query['size']??25,FILTER_VALIDATE_INT);
    if (!in_array($size,[25,50,100,200],true)) $size=25;
    $p=filter_var($query['p']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>5000]])?:1;
    $status=is_string($query['status']??null)&&isset(seo_list_status_options()[$query['status']])?$query['status']:'';
    return ['q'=>$q,'category'=>$category,'sort'=>$sort,'dir'=>$dir,'size'=>$size,'p'=>$p,'status'=>$status];
}
function seo_sort_value(array $row,string $key): string {
    if (str_starts_with($key,'gsc_')) {
        $metric=substr($key,4);$m=$row['gsc']??null;
        if ($m===null||!isset($m[$metric])||(in_array($metric,['ctr','position'],true)&&(float)$m['impressions']===0.0)) return '';
        return (string)$m[$metric];
    }
    return $key==='path'?$row['path']:implode(' · ',$key==='robots'?array_merge($row['robots'],$row['googlebot']):$row[$key]);
}
function seo_list_matches(array $rows,array $filters): array {
    $matches=array_values(array_filter($rows,static function($row) use ($filters) {
        if ($filters['category']!=='' && $row['category']!==$filters['category']) return false;
        if (!seo_list_status_matches($row,$filters['status']??'')) return false;
        if (($filters['index_status']??'')!=='' && ($row['index_status']??'unchecked')!==$filters['index_status']) return false;
        if ($filters['q']==='') return true;
        $haystack=implode(' ',[$row['path'],seo_category_label($row['category']),implode(' ',$row['title']),implode(' ',$row['description']),implode(' ',$row['robots']),implode(' ',$row['googlebot'])]);
        return function_exists('mb_stripos')?mb_stripos($haystack,$filters['q'],0,'UTF-8')!==false:stripos($haystack,$filters['q'])!==false;
    }));
    usort($matches,static function($a,$b) use ($filters) {
        $key=$filters['sort'];
        $av=seo_sort_value($a,$key);$bv=seo_sort_value($b,$key);
        $numeric=str_starts_with($key,'gsc_');
        if ($key!=='path') {
            $am=(!$numeric&&$a['error']!==null)||trim($av)==='';$bm=(!$numeric&&$b['error']!==null)||trim($bv)==='';
            if ($am!==$bm) return $am?1:-1;
        }
        $order=$numeric?((float)$av<=>(float)$bv):strnatcasecmp($av,$bv);
        return $order!==0?($filters['dir']==='desc'?-$order:$order):strcmp($a['path'],$b['path']);
    });
    return $matches;
}
function seo_list_results(array $rows,array $filters): array {
    $matches=seo_list_matches($rows,$filters);
    $total=count($matches);$pages=max(1,(int)ceil($total/$filters['size']));
    $p=min($pages,$filters['p']);$offset=($p-1)*$filters['size'];
    return ['rows'=>array_slice($matches,$offset,$filters['size']),'total'=>$total,'pages'=>$pages,'p'=>$p,'from'=>$total?$offset+1:0,'to'=>min($total,$offset+$filters['size'])];
}


/** Image candidates come only from already published metadata and verified local image files. */
function seo_existing_image_url(string $root,string $value): ?string {
    if (str_starts_with($value,SEO_PUBLIC_ORIGIN.'/')) $value=substr($value,strlen(SEO_PUBLIC_ORIGIN));
    if (strlen($value)>500 || !preg_match('~^/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+\.(?:webp|avif|png|jpe?g|gif)$~iD',$value)) return null;
    $parts=explode('/',trim($value,'/'));
    if (in_array(strtolower($parts[0]),['admin','api','private-admin','wp-admin','wp-includes','wp-content'],true)) return null;
    $realRoot=realpath($root);$file=$root.$value;$real=realpath($file);
    if ($realRoot===false || is_link($root) || $real===false || $real!==$realRoot.$value || is_link($file) || !is_file($file) || !is_readable($file)) return null;
    return SEO_PUBLIC_ORIGIN.$value;
}
function seo_image_choices(string $root,array $rows,array $current): array {
    $choices=[];
    $sources=[$current];
    foreach ($rows as $row) if ($row['error']===null) $sources[]=$row['og_image']??[];
    foreach ($sources as $images) foreach ($images as $image) {
        $url=seo_existing_image_url($root,$image);
        if ($url!==null) $choices[$url]=basename($url);
    }
    natcasesort($choices);return $choices;
}
function seo_preview_fields(array $metadata): array {
    $fields=[];
    foreach (['title','description','og_title','og_description'] as $key) $fields[$key]=$metadata[$key][0]??'';
    return $fields;
}
function seo_preview_robot_options(array $user): array {
    $options=[''=>'Keep current directives'];
    if (in_array($user['role']??'', ['owner','admin'],true)) $options+=['index,follow'=>'Index, follow','noindex,follow'=>'Noindex, follow','noindex,nofollow'=>'Noindex, nofollow'];
    return $options;
}
function seo_preview_length(string $value): int {
    return function_exists('mb_strlen')?mb_strlen($value,'UTF-8'):strlen($value);
}
