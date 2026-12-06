<?php
declare(strict_types=1);
namespace ITH\Admin;
use RuntimeException;
require_once __DIR__.'/SeoInventory.php';

function affiliate_inventory_label(mixed $value): ?string {
    return is_string($value)&&preg_match('/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/D',$value)?$value:null;
}
function affiliate_inventory_target(string $url,bool $sponsored=false): ?array {
    if (strlen($url)>8192) return null;
    $p=parse_url($url);
    if (!is_array($p)||($p['scheme']??null)!=='https'||isset($p['user'])||isset($p['pass'])||isset($p['port'])) return null;
    $host=strtolower($p['host']??'');
    if (!preg_match('/^[a-z0-9][a-z0-9.-]{0,150}$/D',$host)) return null;
    $tp=in_array($host,['tp.st','tp.media','tpwgt.com'],true)||str_ends_with($host,'.tpm.li')||str_ends_with($host,'.tpk.lv');
    $awin=in_array($host,['awin1.com','www.awin1.com','awinaffiliate.com','www.awinaffiliate.com'],true);
    if (!$tp&&!$awin&&!$sponsored) return null;
    $query=[];parse_str($p['query']??'',$query);
    $label=null;$campaign=null;
    if ($tp) {
        $label=affiliate_inventory_label($query['sub_id']??null);
        if ($host==='tpwgt.com'&&is_string($query['shmarker']??null)&&preg_match('/^[0-9]+\.(.+)$/D',$query['shmarker'],$m)) $label=affiliate_inventory_label($m[1]);
        if (is_string($query['campaign_id']??null)&&preg_match('/^[1-9][0-9]{0,18}$/D',$query['campaign_id'])) $campaign=$query['campaign_id'];
        $stem=explode('.',$host)[0];
        $known=['booking'=>'84','agoda'=>'104','getyourguide'=>'108','discovercars'=>'117','airalo'=>'541'];
        // Only provider domains of short links already verified in site code.
        if ($campaign===null&&(str_ends_with($host,'.tpm.li')||str_ends_with($host,'.tpk.lv'))) $campaign=$known[$stem]??null;
    }
    return ['network'=>$tp?'tp':($awin?'awin':'other'),'host'=>$host,'tracking'=>$label,'campaign'=>$campaign,'target'=>hash('sha256',$url)];
}
function affiliate_inventory_scan_html(string $html,string $path): array {
    $doc=new \DOMDocument();$old=libxml_use_internal_errors(true);
    try {$ok=$doc->loadHTML('<?xml encoding="UTF-8">'.$html,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING);}
    finally {libxml_clear_errors();libxml_use_internal_errors($old);}
    if (!$ok) throw new RuntimeException('invalid_page');
    $xp=new \DOMXPath($doc);$out=[];
    $add=static function(array $item,string $kind,string $label)use(&$out,$path):void {
        $label=seo_text($label);
        if (strlen($label)>240) $label='';
        $r=['page'=>$path,'kind'=>$kind,'name'=>$label]+$item;
        $key=$kind.'|'.$item['target'];
        if (isset($out[$key])) {$out[$key]['placements']++;return;}
        $out[$key]=$r+['placements'=>1];
    };
    foreach ($xp->query('//a[@href]') as $a) {
        $rel=preg_split('/\s+/',strtolower(trim($a->getAttribute('rel'))));
        $item=affiliate_inventory_target($a->getAttribute('href'),in_array('sponsored',$rel,true));
        if ($item) $add($item,'link',$a->getAttribute('aria-label')?:$a->textContent);
    }
    foreach ($xp->query('//iframe[@src or @data-consent-src or @srcdoc] | //script[@src]') as $node) {
        $src=$node->getAttribute('data-consent-src')?:$node->getAttribute('src');
        if ($src==='/widgets/discovercars.html') {
            $add(['network'=>'tp','host'=>'discovercars widget','tracking'=>null,'campaign'=>'117','target'=>hash('sha256',$src)],'widget','DiscoverCars');
        } else {
            $item=affiliate_inventory_target($src);
            if ($item&&$item['host']==='tpwgt.com') $add($item,'widget',$node->getAttribute('title'));
        }
        // Parse srcdoc as inert HTML; no network, no script execution.
        $html2=$node->getAttribute('srcdoc');
        if ($html2!==''&&strlen($html2)<100000) {
            $nested=new \DOMDocument();$old=libxml_use_internal_errors(true);
            try {$ok2=$nested->loadHTML($html2,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING);}
            finally {libxml_clear_errors();libxml_use_internal_errors($old);}
            if ($ok2) foreach ($nested->getElementsByTagName('script') as $script) {
                $item=affiliate_inventory_target($script->getAttribute('src'));
                if ($item&&$item['host']==='tpwgt.com') $add($item,'widget',$node->getAttribute('title'));
            }
        }
    }
    // Consent/lazy-rendered widgets may expose only a stable container in SSR.
    foreach ($xp->query('//*[@data-testid]') as $node) {
        $id=$node->getAttribute('data-testid');
        $known=['agoda-hotel-search-widget'=>['Agoda','104'],'booking-hotel-search-widget'=>['Booking.com','84'],'discovercars-search-widget'=>['DiscoverCars','117']];
        if (!isset($known[$id])) continue;
        [$name,$campaign]=$known[$id];
        $already=false;foreach ($out as $item) if ($item['kind']==='widget'&&$item['campaign']===$campaign) {$already=true;break;}
        if (!$already) $add(['network'=>'tp','host'=>'widget placeholder','tracking'=>null,'campaign'=>$campaign,'target'=>hash('sha256',$id)],'widget',$name);
    }
    return array_values($out);
}
function affiliate_inventory_validate(array $payload): array {
    if (($payload['version']??null)!==1||!is_int($payload['created']??null)||$payload['created']<1||$payload['created']>time()+60
        ||!is_int($payload['pages']??null)||$payload['pages']<1||$payload['pages']>5000
        ||!is_array($payload['rows']??null)||!array_is_list($payload['rows'])||count($payload['rows'])>15000) throw new RuntimeException('invalid_inventory');
    $out=[];
    foreach ($payload['rows'] as $r) {
        if (!is_array($r)||!is_string($r['page']??null)||!seo_page_path($r['page'])
            ||!in_array($r['network']??null,['tp','awin','other'],true)||!in_array($r['kind']??null,['link','widget'],true)
            ||!is_string($r['host']??null)||!preg_match('/^[a-z0-9][a-z0-9. -]{0,150}$/D',$r['host'])
            ||!is_string($r['target']??null)||!preg_match('/^[a-f0-9]{64}$/D',$r['target'])
            ||!array_key_exists('tracking',$r)||($r['tracking']!==null&&affiliate_inventory_label($r['tracking'])===null)
            ||!array_key_exists('campaign',$r)||($r['campaign']!==null&&(!is_string($r['campaign'])||!preg_match('/^[1-9][0-9]{0,18}$/D',$r['campaign'])))
            ||!is_string($r['name']??null)||strlen($r['name'])>240||!is_int($r['placements']??null)||$r['placements']<1||$r['placements']>10000) throw new RuntimeException('invalid_inventory');
        $out[] = array_intersect_key($r,array_flip(['page','kind','name','network','host','tracking','campaign','target','placements']));
    }
    return ['version'=>1,'created'=>$payload['created'],'pages'=>$payload['pages'],'rows'=>$out];
}
function affiliate_inventory_read(?string $file=null): ?array {
    $file??=dirname(__DIR__).'/affiliate-inventory.json';
    if (!file_exists($file)&&!is_link($file)) return null;
    if (is_link($file)||!is_file($file)||!is_readable($file)) throw new RuntimeException('invalid_inventory');
    $raw=@file_get_contents($file,false,null,0,8000001);
    if (!is_string($raw)||strlen($raw)>8000000) throw new RuntimeException('invalid_inventory');
    return affiliate_inventory_validate(json_decode($raw,true,12,JSON_THROW_ON_ERROR));
}
function affiliate_inventory_build(string $root): array {
    $paths=seo_sitemap_paths($root);$rows=[];$bytes=0;$deadline=microtime(true)+40;
    foreach ($paths as $path) {
        if ($bytes>=200000000||microtime(true)>$deadline) throw new RuntimeException('inventory_budget');
        $html=seo_read_file($root,ltrim($path,'/').'index.html',min(SEO_HTML_LIMIT,200000000-$bytes),true);
        $bytes+=strlen($html);
        foreach (affiliate_inventory_scan_html($html,$path) as $r) {
            $rows[]=$r;if(count($rows)>15000) throw new RuntimeException('inventory_budget');
        }
    }
    return affiliate_inventory_validate(['version'=>1,'created'=>time(),'pages'=>count($paths),'rows'=>$rows]);
}
function affiliate_inventory_save(string $file,array $payload): void {
    $json=json_encode(affiliate_inventory_validate($payload),JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES);
    if (strlen($json)>8000000||is_link($file)) throw new RuntimeException('invalid_inventory');
    $tmp=tempnam(dirname($file),'.affiliate-inventory-');
    if ($tmp===false) throw new RuntimeException('inventory_write');
    try {
        if (!chmod($tmp,0600)||file_put_contents($tmp,$json,LOCK_EX)!==strlen($json)||!rename($tmp,$file)) throw new RuntimeException('inventory_write');
    } finally {if (is_file($tmp)) @unlink($tmp);}
}
function affiliate_inventory_index(array $rows): array {
    $index=[];
    foreach ($rows as $i=>$r) if ($r['network']==='tp'&&$r['tracking']!==null) $index['id:'.$r['tracking']][]=$i;
    return $index;
}
function affiliate_inventory_match(array $rows,array $index,?string $label,string $campaign): array {
    if ($label===null) return ['page'=>null,'row'=>null];
    $matches=[];
    foreach ($index['id:'.$label]??[] as $i) {
        $r=$rows[$i];
        if ($r['campaign']!==null&&$r['campaign']!==$campaign) continue;
        $matches[]=$i;
    }
    $pages=[];foreach ($matches as $i) $pages[$rows[$i]['page']]=true;
    if (count($pages)!==1) return ['page'=>null,'row'=>null];
    return ['page'=>array_key_first($pages),'row'=>count($matches)===1?$matches[0]:null];
}
