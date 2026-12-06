<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
require_once __DIR__.'/AffiliateInventory.php';
const AFFILIATE_DETAIL_LIMIT=1000;
function affiliate_detail_sources(): array {
    return ['tp-detail','awin-partner-detail','awin-sales-detail'];
}
function affiliate_detail_base(string $source): string {
    return match($source) {
        'tp-detail'=>'tp-stats',
        'awin-partner-detail'=>'awin-performance',
        'awin-sales-detail'=>'awin-transactions',
        default=>throw new RuntimeException('unsupported_source'),
    };
}
// Retain only owner-approved non-personal labels. Unknown values are combined
// in the campaign's unattributed bucket before persistence.
function affiliate_tracking_labels(?string $file=null): array {
    $file??=dirname(__DIR__).'/affiliate-tracking-labels.json';
    if (!file_exists($file)&&!is_link($file)) return affiliate_inventory_approved_labels();
    if (is_link($file)||!is_file($file)||!is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw=@file_get_contents($file,false,null,0,131073);
    if (!is_string($raw)||strlen($raw)>131072) throw new AnalyticsRemoteError('configuration');
    try {$labels=json_decode($raw,true,8,JSON_THROW_ON_ERROR);} catch (\Throwable $e) {throw new AnalyticsRemoteError('configuration');}
    if (!is_array($labels)||!array_is_list($labels)||count($labels)>2000) throw new AnalyticsRemoteError('configuration');
    $out=[];
    foreach ($labels as $label) {
        if (!is_string($label)||!preg_match('/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/D',$label)) throw new AnalyticsRemoteError('configuration');
        $out['id:'.$label]=true;
    }
    return $out+affiliate_inventory_approved_labels();
}
function affiliate_inventory_approved_labels(): array {
    try {$inventory=affiliate_inventory_read();} catch (\Throwable $e) {return [];}
    return array_fill_keys(array_keys(affiliate_inventory_index($inventory['rows']??[])),true);
}
function affiliate_detail_id(mixed $id): string {
    if ((!is_int($id)&&!is_string($id))||!preg_match('/^[1-9][0-9]{0,18}$/D',(string)$id)) throw new AnalyticsRemoteError('invalid_response');
    return (string)$id;
}
function affiliate_detail_metrics(string $source,array $payload): array {
    if (count($payload)!==2||($payload['version']??null)!==1||!is_array($payload['rows']??null)
        ||!array_is_list($payload['rows'])||count($payload['rows'])>AFFILIATE_DETAIL_LIMIT||!$payload['rows']) throw new RuntimeException('invalid_metrics');
    $out=[];$seen=[];$base=affiliate_detail_base($source);
    foreach ($payload['rows'] as $row) {
        if (!is_array($row)||count($row)!==($source==='tp-detail'?3:2)||!is_array($row['metrics']??null)) throw new RuntimeException('invalid_metrics');
        $id=affiliate_detail_id($row['partner_id']??null);
        $label=$row['tracking']??null;
        if ($source==='tp-detail'&&(!array_key_exists('tracking',$row)||($label!==null&&(!is_string($label)||!preg_match('/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/D',$label))))) throw new RuntimeException('invalid_metrics');
        $key=$id.'|'.($label??'');
        if (isset($seen[$key])) throw new RuntimeException('invalid_metrics');
        $seen[$key]=true;
        $item=['partner_id'=>$id,'metrics'=>analytics_metrics($base,$row['metrics'])];
        if ($source==='tp-detail') $item['tracking']=$label;
        $out[]=$item;
    }
    return ['version'=>1,'rows'=>$out];
}
function affiliate_tp_request(string $property,string $day): array {
    $request=analytics_tp_request($property,$day);
    $request['group']=['traffic_source','campaign_id','sub_id'];
    $request['fields']=array_merge($request['group'],analytics_source('tp-stats'));
    $request['limit']=AFFILIATE_DETAIL_LIMIT;
    return $request;
}
function affiliate_tp_parse(string $property,string $day,array $response,array $labels): array {
    $request=affiliate_tp_request($property,$day);
    $rows=$response['results']??null;
    if (!is_array($rows)||!array_is_list($rows)||count($rows)>AFFILIATE_DETAIL_LIMIT
        ||!in_array($response['total_rows']??null,[count($rows),(string)count($rows)],true)
        ||!in_array($response['offset']??null,[0,'0'],true)
        ||($response['group']??null)!==$request['group']) throw new AnalyticsRemoteError('invalid_response');
    $fields=$response['fields']??null;
    if (!is_array($fields)||!array_is_list($fields)||count($fields)!==count($request['fields'])||array_diff($request['fields'],$fields)) throw new AnalyticsRemoteError('invalid_response');
    // Reuse existing filter and scope validation after checking grouping.
    $legacy=analytics_tp_request($property,$day);
    $envelope=$response;
    $envelope['group']=$legacy['group'];$envelope['fields']=$legacy['fields'];
    $envelope['results']=[];$envelope['total_rows']=0;
    analytics_tp_parse($property,$day,$envelope);
    $out=[];$seen=[];
    foreach ($rows as $row) {
        if (!is_array($row)||!array_key_exists('sub_id',$row)) throw new AnalyticsRemoteError('invalid_response');
        $id=affiliate_detail_id($row['campaign_id']??null);
        $raw=$row['sub_id'];
        if ($raw!==null&&(!is_string($raw)||strlen($raw)>4096)) throw new AnalyticsRemoteError('invalid_response');
        $rawKey=$id.'|'.json_encode($raw,JSON_THROW_ON_ERROR);
        if (isset($seen[$rawKey])) throw new AnalyticsRemoteError('invalid_response');
        $seen[$rawKey]=true;
        $one=$envelope;$one['results']=[$row];$one['total_rows']=1;
        $metrics=analytics_tp_parse($property,$day,$one)['metrics'];
        $label=is_string($raw)&&isset($labels['id:'.$raw])?$raw:null;
        $key=$id.'|'.($label??'');
        if (!isset($out[$key])) $out[$key]=['partner_id'=>$id,'tracking'=>$label,'metrics'=>$metrics];
        else foreach ($metrics as $name=>$value) $out[$key]['metrics'][$name]=analytics_cj_decimal_add($out[$key]['metrics'][$name],$value);
    }
    return ['timezone'=>'provider-defined','metrics'=>$out?affiliate_detail_metrics('tp-detail',['version'=>1,'rows'=>array_values($out)]):null];
}
function affiliate_tp_report(string $property,string $day,string $token,callable $http): array {
    if (!preg_match('/^[\x21-\x7e]{1,4096}$/D',$token)) throw new AnalyticsRemoteError('configuration');
    $labels=affiliate_tracking_labels();
    $response=$http('https://api.travelpayouts.com/statistics/v1/execute_query',
        ['Content-Type: application/json','X-Access-Token: '.$token],json_encode(affiliate_tp_request($property,$day),JSON_THROW_ON_ERROR));
    return affiliate_tp_parse($property,$day,$response,$labels);
}
function affiliate_awin_parse(string $source,string $property,string $day,array $rows): array {
    $base=affiliate_detail_base($source);
    // Validate the whole response, including duplicate transaction IDs.
    $report=analytics_awin_parse($base,$property,$day,$rows);
    if ($report['metrics']===null) return $report;
    if ($base==='awin-performance'&&isset($rows['body'])) $rows=$rows['body'];
    $groups=[];
    foreach ($rows as $row) {
        $id=affiliate_detail_id($row['advertiserId']??null);
        $groups['id:'.$id][]=$row;
        if (count($groups)>AFFILIATE_DETAIL_LIMIT) throw new AnalyticsRemoteError('invalid_response');
    }
    $out=[];
    foreach ($groups as $key=>$items) $out[]=['partner_id'=>substr($key,3),'metrics'=>analytics_awin_parse($base,$property,$day,$items)['metrics']];
    return ['timezone'=>'UTC','metrics'=>affiliate_detail_metrics($source,['version'=>1,'rows'=>$out])];
}
