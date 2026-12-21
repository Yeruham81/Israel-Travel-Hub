<?php
declare(strict_types=1);
namespace ITH\Admin;

// Private, bounded evidence from the scheduled batch alone. The batch lock
// serializes writers; readers see either the previous or the complete snapshot.
const ANALYTICS_PROVIDER_CADENCE=50400;
const ANALYTICS_PROVIDER_FILE='analytics-provider-health.json';
const ANALYTICS_PROVIDER_LABELS=[
    'ga4'=>'Google Analytics (GA4)','gsc'=>'Google Search Console','bing'=>'Bing Webmaster Tools',
    'tp'=>'Travelpayouts','awin'=>'Awin','cj'=>'CJ','clarity'=>'Microsoft Clarity',
];
const ANALYTICS_PROVIDER_STREAMS=[
    'ga4'=>['ga4','Overview'],'ga4-detail'=>['ga4','Detail'],
    'gsc'=>['gsc','Search performance'],'gsc-ai'=>['gsc','AI performance'],
    'bing'=>['bing','Search performance'],
    'tp-stats'=>['tp','Statistics'],'tp-detail'=>['tp','Detail'],'tp-finance'=>['tp','Finance'],'tp-payouts'=>['tp','Payouts'],
    'awin-performance'=>['awin','Performance'],'awin-transactions'=>['awin','Transactions'],
    'awin-partner-detail'=>['awin','Partner detail'],'awin-sales-detail'=>['awin','Sales detail'],
    'cj'=>['cj','Reports'],
    'clarity-overall'=>['clarity','Overall'],'clarity-pages'=>['clarity','Pages'],'clarity-devices'=>['clarity','Devices'],
];

function analytics_health_error(string $code): string {
    return preg_match('/^(?:http_[1-5][0-9]{2}|transport(?:_timeout|_size)?|invalid_response(?:_rate|_conversion)?|bing_query_(?:json|envelope|row_limit|date|label|metrics|duplicate|no_valid_rows|storage|older)|configuration|internal)$/D',$code)?$code:'internal';
}
function analytics_health_id(string $source,string $property): string {
    return $source.':'.hash('sha256',$property);
}
function analytics_health_read(string $root,int $now): ?array {
    $file=$root.'/'.ANALYTICS_PROVIDER_FILE;
    if (!file_exists($file)&&!is_link($file)) return null;
    if (is_link($file)||!is_file($file)) throw new \RuntimeException('Invalid provider health file');
    $raw=@file_get_contents($file,false,null,0,65537);
    if (!is_string($raw)||strlen($raw)>65536) throw new \RuntimeException('Invalid provider health file');
    $state=json_decode($raw,true,16,JSON_THROW_ON_ERROR);
    if (!is_array($state)||($state['v']??null)!==1||!is_int($state['completed_at']??null)
        ||$state['completed_at']<1||$state['completed_at']>$now+60||!is_array($state['streams']??null)
        ||count($state['streams'])>64) throw new \RuntimeException('Invalid provider health file');
    foreach ($state['streams'] as $key=>$row) {
        if (!is_string($key)||!is_array($row)||!is_string($row['source']??null)
            ||!isset(ANALYTICS_PROVIDER_STREAMS[$row['source']])
            ||!preg_match('/^'.preg_quote($row['source'],'/').':[a-f0-9]{64}$/D',$key)
            ||!is_int($row['seen_at']??null)||$row['seen_at']<1||$row['seen_at']>$state['completed_at']
            ||!in_array($row['status']??null,['unknown','data','empty','failed'],true)
            ||!is_int($row['at']??null)||$row['at']<0||$row['at']>$state['completed_at']
            ||($row['status']==='unknown'?$row['at']!==0:$row['at']<$row['seen_at'])
            ||($row['status']==='failed'&&(!is_string($row['error']??null)||analytics_health_error($row['error'])!==$row['error']))) {
            throw new \RuntimeException('Invalid provider health stream');
        }
    }
    return $state;
}
function analytics_health_prepare(?array $previous,array $sources,bool $clarity,int $now): array {
    if ($clarity) foreach (['overall','pages','devices'] as $scope) $sources[]=['clarity-'.$scope,''];
    $streams=[];
    foreach ($sources as [$source,$property]) {
        if (!isset(ANALYTICS_PROVIDER_STREAMS[$source])) throw new \RuntimeException('Unknown provider report');
        $id=analytics_health_id($source,$property);
        $streams[$id]=$previous['streams'][$id]??['source'=>$source,'seen_at'=>$now,'status'=>'unknown','at'=>0,'error'=>null];
    }
    if (count($streams)>64) throw new \RuntimeException('Too many provider reports');
    return ['v'=>1,'completed_at'=>$now,'streams'=>$streams];
}
function analytics_health_record(array &$state,string $source,string $property,string $status,int $at,?string $error=null): void {
    $id=analytics_health_id($source,$property);
    if (!isset($state['streams'][$id])||!in_array($status,['data','empty','failed'],true)) return;
    $row=&$state['streams'][$id];
    if ($at<$row['at']) return;
    $row['status']=$status;$row['at']=$at;$row['error']=$status==='failed'?analytics_health_error($error??'internal'):null;
}
function analytics_health_write(string $root,array $state,int $now): void {
    $state['completed_at']=$now;
    $file=$root.'/'.ANALYTICS_PROVIDER_FILE;
    if (is_link($root)||is_link($file)) throw new \RuntimeException('Invalid provider health destination');
    $tmp=tempnam($root,'.provider-health-');
    if ($tmp===false) throw new \RuntimeException('Provider health storage unavailable');
    try {
        $data=json_encode($state,JSON_THROW_ON_ERROR);
        if (strlen($data)>65536||!chmod($tmp,0600)||file_put_contents($tmp,$data)!==strlen($data)||!rename($tmp,$file))
            throw new \RuntimeException('Provider health storage unavailable');
    } finally { if (is_file($tmp)) @unlink($tmp); }
}
// Each report (and configured property) must provide its own positive evidence.
// Missing/late reports cannot be disguised by a sibling report's success.
function analytics_health_observations(array $state,int $now,int $enabledAt): array {
    if ($state['completed_at']>$now||$now-$state['completed_at']>ANALYTICS_PROVIDER_CADENCE) return [];
    $out=[];
    foreach ($state['streams'] as $id=>$row) {
        [$provider,$label]=ANALYTICS_PROVIDER_STREAMS[$row['source']];
        $key='provider:'.$id;$label=ANALYTICS_PROVIDER_LABELS[$provider].' — '.$label;
        $base=max($row['seen_at'],$enabledAt);$at=$row['at'];
        if ($row['status']==='failed'&&$at>=$enabledAt) {
            $out[$key]=notification_observation($key,'persistent','fault',$at,$label.' — Collection failed ('.$row['error'].')');
        } elseif ($now-max($base,$at)>ANALYTICS_PROVIDER_CADENCE) {
            $out[$key]=notification_observation($key,'persistent','fault',max($base,$at)+ANALYTICS_PROVIDER_CADENCE,
                $label.' — No recent scheduled result');
        } elseif (in_array($row['status'],['data','empty'],true)&&$at>=$enabledAt&&$at<=$now) {
            $out[$key]=notification_observation($key,'persistent','healthy',$at,$label.' — Scheduled report collection restored');
        }
    }
    return $out;
}
