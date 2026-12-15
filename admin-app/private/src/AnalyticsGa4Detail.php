<?php
declare(strict_types=1);
namespace ITH\Admin;

// Independent, versioned GA4 aggregate payload. No user IDs, URLs, free-form
// campaign values, event parameters or individual visitor records are requested.
function analytics_ga4_detail_specs(): array {
    $traffic=['sessions','screenPageViews','engagedSessions'];
    return [
        'overview'=>[null,['sessions','activeUsers','screenPageViews','newUsers','engagedSessions','userEngagementDuration'],1],
        'events'=>['eventName',['eventCount'],2],
        'channels'=>['sessionDefaultChannelGroup',$traffic,40],
        'countries'=>['country',$traffic,300],
        'devices'=>['deviceCategory',$traffic,10],
    ];
}
function analytics_ga4_detail_events(): array {
    return ['generate_lead','floating_contact_click'];
}
function analytics_ga4_detail_requests(string $property,string $from,string $to,?array $specs=null): array {
    analytics_identity('ga4',$property,$from);
    analytics_identity('ga4',$property,$to);
    if ($from>$to || (new \DateTimeImmutable($from))->diff(new \DateTimeImmutable($to))->days>365)
        throw new \RuntimeException('invalid_reporting_date');
    $requests=[];
    foreach (($specs??analytics_ga4_detail_specs()) as $name=>[$dimension,$metrics,$limit]) {
        $r=['dateRanges'=>[['startDate'=>$from,'endDate'=>$to]],
            'metrics'=>array_map(static fn($m)=>['name'=>$m],$metrics),'limit'=>$limit];
        if ($dimension!==null) {
            $dimensions=is_array($dimension)?$dimension:[$dimension];
            $r['dimensions']=array_map(static fn($d)=>['name'=>$d],$dimensions);
            $r['orderBys']=[['dimension'=>['dimensionName'=>$dimensions[0]]]];
        }
        if ($name==='events') $r['dimensionFilter']=['filter'=>['fieldName'=>'eventName',
            'inListFilter'=>['values'=>analytics_ga4_detail_events(),'caseSensitive'=>true]]];
        $requests[]=$r;
    }
    return $requests;
}
function analytics_ga4_detail_value(string $name,mixed $v): string {
    if (!is_string($v) && !is_int($v)) throw new \RuntimeException('invalid_metrics');
    if ($name==='sessionKeyEventRate:generate_lead') {
        // GA4 FLOAT metric values are strings; accept bounded decimal and scientific notation.
        $s=(string)$v;
        if (strlen($s)>64||!preg_match('/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]{1,3})?$/D',$s)||!is_finite((float)$s)||(float)$s<0||(float)$s>1) throw new AnalyticsRemoteError('invalid_response_rate');
        return (string)$v;
    }
    $pattern=$name==='userEngagementDuration'
        ?'/^(?:0|[1-9][0-9]{0,19})(?:\.[0-9]{1,12})?$/D'
        :'/^(?:0|[1-9][0-9]{0,19})$/D';
    if (!preg_match($pattern,(string)$v)) throw new \RuntimeException('invalid_metrics');
    return (string)$v;
}
function analytics_ga4_detail_timezone(mixed $zone): string {
    if (!is_string($zone)||!in_array($zone,\DateTimeZone::listIdentifiers(\DateTimeZone::ALL_WITH_BC),true))
        throw new \RuntimeException('invalid_metrics');
    return $zone;
}
function analytics_ga4_order(array $input,array $keys): array {
    if (count($input)!==count($keys)||array_diff($keys,array_keys($input))) throw new \RuntimeException('invalid_metrics');
    $out=[];foreach ($keys as $key) $out[$key]=$input[$key];return $out;
}
function analytics_ga4_detail_metrics(array $payload,?array $specs=null): array {
    $specs??=analytics_ga4_detail_specs();
    $payload=analytics_ga4_order($payload,['version','reports']);
    if (!is_array($payload['reports'])) throw new \RuntimeException('invalid_metrics');
    $payload['reports']=analytics_ga4_order($payload['reports'],array_keys($specs));
    foreach ($specs as $name=>[$dim,$keys,$limit]) {
        $r=$payload['reports'][$name];
        if (!is_array($r)) throw new \RuntimeException('invalid_metrics');
        $r=analytics_ga4_order($r,['timezone','rowCount','thresholded','otherRow','sampled','rows']);
        if (!is_array($r['rows'])||!array_is_list($r['rows'])) throw new \RuntimeException('invalid_metrics');
        foreach ($r['rows'] as &$row) {
            if (!is_array($row)) throw new \RuntimeException('invalid_metrics');
            $row=analytics_ga4_order($row,['dimension','metrics']);
            if (!is_array($row['metrics'])) throw new \RuntimeException('invalid_metrics');
            $row['metrics']=analytics_ga4_order($row['metrics'],$keys);
        }
        unset($row);
        $payload['reports'][$name]=$r;
    }
    if (array_keys($payload)!==['version','reports'] || $payload['version']!==1 || !is_array($payload['reports'])
        || array_keys($payload['reports'])!==array_keys($specs)) throw new \RuntimeException('invalid_metrics');
    $zones=[];
    foreach ($specs as $name=>[$dimension,$metrics,$limit]) {
        $report=$payload['reports'][$name];
        if (!is_array($report)||array_keys($report)!==['timezone','rowCount','thresholded','otherRow','sampled','rows']
            || !is_int($report['rowCount'])||$report['rowCount']<0
            || !is_bool($report['thresholded'])||!is_bool($report['otherRow'])||!is_bool($report['sampled'])
            || !is_array($report['rows'])||!array_is_list($report['rows'])
            || count($report['rows'])!==min($limit,$report['rowCount'])) throw new \RuntimeException('invalid_metrics');
        $zones[analytics_ga4_detail_timezone($report['timezone'])]=true;
        $seen=[];
        foreach ($report['rows'] as $i=>$row) {
            if (!is_array($row)||array_keys($row)!==['dimension','metrics']||!is_array($row['metrics'])
                || array_keys($row['metrics'])!==$metrics) throw new \RuntimeException('invalid_metrics');
            $d=$row['dimension'];
            if ($dimension===null) {
                if ($d!==null || $report['rowCount']>1) throw new \RuntimeException('invalid_metrics');
            } else {
                if (!is_string($d)||$d===''||strlen($d)>160||!preg_match('//u',$d)
                    || preg_match('/[\x00-\x1f\x7f]/',$d)||isset($seen[$d])
                    || ($name==='events'&&!in_array($d,analytics_ga4_detail_events(),true)))
                    throw new \RuntimeException('invalid_metrics');
                $seen[$d]=true;
            }
            foreach ($metrics as $m) $payload['reports'][$name]['rows'][$i]['metrics'][$m]=analytics_ga4_detail_value($m,$row['metrics'][$m]);
        }
        if ($dimension===null && $report['rowCount']>1) throw new \RuntimeException('invalid_metrics');
    }
    if (count($zones)!==1) throw new \RuntimeException('invalid_metrics');
    return $payload;
}
function analytics_ga4_detail_parse(array $response,?array $specs=null,?callable $normalize=null): array {
    $specs??=analytics_ga4_detail_specs();
    try {
        $reports=$response['reports']??null;
        if (!is_array($reports)||!array_is_list($reports)||count($reports)!==count($specs)) throw new \RuntimeException('invalid_metrics');
        $payload=['version'=>1,'reports'=>[]];$any=false;$i=0;
        foreach ($specs as $name=>[$dimension,$metrics,$limit]) {
            $report=$reports[$i++];
            if (!is_array($report)||isset($report['error'])||!is_array($report['metadata']??null))
                throw new \RuntimeException('invalid_metrics');
            $meta=$report['metadata'];$zone=analytics_ga4_detail_timezone($meta['timeZone']??null);
            $rows=$report['rows']??[];
            if (!is_array($rows)||!array_is_list($rows)|| (array_key_exists('rows',$report)&&$report['rows']===null))
                throw new \RuntimeException('invalid_metrics');
            $metricHeaders=$report['metricHeaders']??null;$dimHeaders=$report['dimensionHeaders']??[];
            if (!$rows&&!array_key_exists('metricHeaders',$report)) {
                if (($report['kind']??null)!=='analyticsData#runReport'||$dimHeaders!==[]||
                    !empty($report['totals'])||!empty($report['maximums'])||!empty($report['minimums']))
                    throw new \RuntimeException('invalid_metrics');
            } elseif (!is_array($metricHeaders)||array_column($metricHeaders,'name')!==$metrics
                || !is_array($dimHeaders)||array_column($dimHeaders,'name')!==($dimension===null?[]:(is_array($dimension)?$dimension:[$dimension])))
                throw new \RuntimeException('invalid_metrics');
            $count=$report['rowCount']??0;
            if (!is_int($count)||$count<0||count($rows)!==min($limit,$count))
                throw new \RuntimeException('invalid_metrics');
            foreach (['subjectToThresholding','dataLossFromOtherRow'] as $flag)
                if (array_key_exists($flag,$meta)&&!is_bool($meta[$flag])) throw new \RuntimeException('invalid_metrics');
            $sampling=$meta['samplingMetadatas']??[];
            if (!is_array($sampling)||!array_is_list($sampling)) throw new \RuntimeException('invalid_metrics');
            $normalized=['timezone'=>$zone,'rowCount'=>$count,'thresholded'=>$meta['subjectToThresholding']??false,
                'otherRow'=>$meta['dataLossFromOtherRow']??false,'sampled'=>$sampling!==[],'rows'=>[]];
            foreach ($rows as $row) {
                if (!is_array($row)||!is_array($row['metricValues']??null)||!array_is_list($row['metricValues'])
                    ||count($row['metricValues'])!==count($metrics)) throw new \RuntimeException('invalid_metrics');
                $dims=$row['dimensionValues']??[];
                if (!is_array($dims)||!array_is_list($dims)||count($dims)!==($dimension===null?0:(is_array($dimension)?count($dimension):1)))
                    throw new \RuntimeException('invalid_metrics');
                $values=[];
                foreach ($metrics as $k=>$metric) $values[$metric]=analytics_ga4_detail_value($metric,$row['metricValues'][$k]['value']??null);
                $label=$dimension===null?null:($dims[0]['value']??null);
                if ($dimension!==null&&$normalize!==null) {
                    $label=$normalize($name,$dims,count($normalized['rows']));
                } elseif (is_array($dimension)) {
                    if ($normalize===null) throw new \RuntimeException('invalid_metrics');
                    $label=$normalize($name,$dims,count($normalized['rows']));
                }
                $normalized['rows'][]=['dimension'=>$label,'metrics'=>$values];
            }
            $payload['reports'][$name]=$normalized;
            $any=$any||$count>0||$normalized['thresholded']||$normalized['otherRow']||$normalized['sampled'];
        }
        $payload=analytics_ga4_detail_metrics($payload,$specs);
        return ['timezone'=>reset($payload['reports'])['timezone'],'metrics'=>$any?$payload:null];
    } catch (AnalyticsRemoteError $e) { throw $e; }
      catch (\Throwable $e) {
        throw new AnalyticsRemoteError('invalid_response');
    }
}
function analytics_ga4_detail_report(string $property,string $from,string $to,string $token,callable $http): array {
    $requests=analytics_ga4_detail_requests($property,$from,$to);
    $response=$http('https://analyticsdata.googleapis.com/v1beta/properties/'.$property.':batchRunReports',
        ['Content-Type: application/json','Authorization: Bearer '.$token],
        json_encode(['requests'=>$requests],JSON_THROW_ON_ERROR));
    return analytics_ga4_detail_parse($response);
}
