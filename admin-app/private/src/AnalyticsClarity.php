<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/AnalyticsGoogle.php';

const CLARITY_SCOPES=['overall'=>'','pages'=>'URL','devices'=>'Device'];
const CLARITY_FIELDS=[
    'Traffic'=>['totalSessionCount'=>'sessions','totalBotSessionCount'=>'bots'],
    'ScrollDepth'=>['averageScrollDepth'=>'scroll'],
    'EngagementTime'=>['activeTime'=>'active_time','totalTime'=>'total_time'],
    'DeadClickCount'=>['sessionsWithMetricPercentage'=>'dead','subTotal'=>'dead_events'],
    'RageClickCount'=>['sessionsWithMetricPercentage'=>'rage','subTotal'=>'rage_events'],
    'QuickbackClick'=>['sessionsWithMetricPercentage'=>'quickback','subTotal'=>'quickback_events'],
    'ExcessiveScroll'=>['sessionsWithMetricPercentage'=>'excessive','subTotal'=>'excessive_events'],
    'ScriptErrorCount'=>['sessionsWithMetricPercentage'=>'script_error','subTotal'=>'script_error_events'],
    'ErrorClickCount'=>['sessionsWithMetricPercentage'=>'error_click','subTotal'=>'error_click_events'],
];
const CLARITY_COLUMNS=[
    'sessions'=>'Sessions','bots'=>'Bot sessions','scroll'=>'Scroll depth %','active_time'=>'Active time (API value)',
    'dead'=>'Dead click %','rage'=>'Rage click %','quickback'=>'Quickback %','excessive'=>'Excessive scroll %',
    'script_error'=>'Script error %','error_click'=>'Error click %',
];

function clarity_enabled(string $root): bool {
    return is_file($root.'/clarity-token.txt') && !is_link($root.'/clarity-token.txt');
}
function clarity_token(string $root): string {
    $file=$root.'/clarity-token.txt';
    if (!clarity_enabled($root)||!is_readable($file)) throw new AnalyticsRemoteError('configuration');
    $raw=@file_get_contents($file,false,null,0,8193);
    if ($raw===false||strlen($raw)>8192) throw new AnalyticsRemoteError('configuration');
    $token=trim($raw);
    if (!preg_match('/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/D',$token)) throw new AnalyticsRemoteError('configuration');
    return $token;
}
function clarity_group(string $scope,array $row): ?string {
    if ($scope==='overall') return 'Site';
    if ($scope==='devices') {
        $v=$row['Device']??$row['device']??null;
        return is_string($v)&&preg_match('/^[A-Za-z0-9 _-]{1,40}$/D',$v)?$v:null;
    }
    $v=$row['Url']??$row['URL']??null;
    if (!is_string($v)||strlen($v)>2048) return null;
    $parts=parse_url($v);
    if (!is_array($parts)||($parts['scheme']??null)!=='https'||($parts['host']??null)!=='www.israel-taxi.com'
        ||isset($parts['query'])||isset($parts['fragment'])||isset($parts['user'])||isset($parts['port'])) return null;
    $path=$parts['path']??'/';
    if (!preg_match('~^/(?:[a-z0-9][a-z0-9-]*/)*$~D',$path)||strlen($path)>300
        ||preg_match('~^/(?:admin|api|private-admin|widgets)(?:/|$)~D',$path)) return null;
    return $path;
}
function clarity_number(mixed $value,string $field): int|float {
    if ((!is_int($value)&&!is_float($value)&&!is_string($value))||!is_numeric($value)) throw new AnalyticsRemoteError('invalid_response');
    $n=(float)$value;
    if (!is_finite($n)||$n<0||$n>1e12) throw new AnalyticsRemoteError('invalid_response');
    $percentage=in_array($field,['scroll','dead','rage','quickback','excessive','script_error','error_click'],true);
    if ($percentage&&$n>100) throw new AnalyticsRemoteError('invalid_response');
    if (in_array($field,['sessions','bots','dead_events','rage_events','quickback_events','excessive_events','script_error_events','error_click_events'],true)) {
        if (floor($n)!==$n) throw new AnalyticsRemoteError('invalid_response');
        return (int)$n;
    }
    return $n;
}
// Never persist raw URLs, query strings, session identifiers, or provider response bodies.
function clarity_parse(array $response,string $scope): array {
    if (!isset(CLARITY_SCOPES[$scope])||!array_is_list($response)||count($response)>40) throw new AnalyticsRemoteError('invalid_response');
    $rows=[];$seen=[];$limited=false;$omitted=0;
    foreach ($response as $metric) {
        if (!is_array($metric)||!is_string($metric['metricName']??null)||!is_array($metric['information']??null)||!array_is_list($metric['information'])) throw new AnalyticsRemoteError('invalid_response');
        $name=$metric['metricName'];
        if (!isset(CLARITY_FIELDS[$name])) continue;
        if (isset($seen[$name])) throw new AnalyticsRemoteError('invalid_response');
        $seen[$name]=true;
        if (count($metric['information'])>=1000) $limited=true;
        if (count($metric['information'])>1000) throw new AnalyticsRemoteError('invalid_response');
        foreach ($metric['information'] as $row) {
            if (!is_array($row)) throw new AnalyticsRemoteError('invalid_response');
            $group=clarity_group($scope,$row);
            if ($group===null) { $omitted++;continue; }
            foreach (CLARITY_FIELDS[$name] as $key=>$field) {
                if (!array_key_exists($key,$row)||$row[$key]===null) continue;
                if (isset($rows[$group][$field])) throw new AnalyticsRemoteError('invalid_response');
                $rows[$group][$field]=clarity_number($row[$key],$field);
            }
        }
    }
    if ($response&&!$seen) throw new AnalyticsRemoteError('invalid_response');
    ksort($rows,SORT_STRING);
    return ['rows'=>$rows,'limited'=>$limited,'omitted'=>$omitted];
}
function clarity_slot(int $now): int { return (int)floor(($now-14400)/43200); }
function clarity_write(string $path,array $data): void {
    $tmp=tempnam(dirname($path),'.clarity-');
    if ($tmp===false) throw new AnalyticsRemoteError('configuration');
    try {
        $json=json_encode($data,JSON_THROW_ON_ERROR);
        if (!chmod($tmp,0600)||file_put_contents($tmp,$json)!==strlen($json)||!rename($tmp,$path)) throw new AnalyticsRemoteError('configuration');
    } finally { if (is_file($tmp)) @unlink($tmp); }
}
function clarity_read(string $file): ?array {
    if (!is_file($file)||is_link($file)) return null;
    $raw=@file_get_contents($file,false,null,0,2097153);
    if ($raw===false||strlen($raw)>2097152) return null;
    try { $data=json_decode($raw,true,32,JSON_THROW_ON_ERROR);return is_array($data)?$data:null; }
    catch (\JsonException $e) { return null; }
}
// Each scope is attempted once per fixed 12-hour window, including failed attempts.
// Persist the attempt before calling the API. The caller holds the existing analytics batch lock.
function clarity_collect(string $root,int $now,callable $http,callable $canStart,?callable $observe=null): array {
    if (!clarity_enabled($root)) return ['status'=>'disabled','data'=>0,'empty'=>0,'failed'=>0,'deferred'=>0];
    $token=clarity_token($root);
    $dir=$root.'/clarity-snapshots';
    if ((!is_dir($dir)&&!@mkdir($dir,0700))||is_link($dir)) throw new AnalyticsRemoteError('configuration');
    $slot=clarity_slot($now);
    $result=['status'=>'completed','data'=>0,'empty'=>0,'failed'=>0,'deferred'=>0];
    foreach (CLARITY_SCOPES as $scope=>$dimension) {
        $file=$dir.'/'.$slot.'-'.$scope.'.json';
        if (file_exists($file)) continue;
        if (!$canStart()) { $result['deferred']++;continue; }
        $started=time();
        $record=['version'=>1,'scope'=>$scope,'collected_at'=>$started,'window_hours'=>24,'status'=>'running'];
        clarity_write($file,$record);
        try {
            $url='https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=1';
            if ($dimension!=='') $url.='&dimension1='.rawurlencode($dimension);
            $parsed=clarity_parse($http($url,['Authorization: Bearer '.$token,'Content-Type: application/json'],null),$scope);
            $record['status']=$parsed['rows']?'data':'empty';
            $record+=$parsed;
            clarity_write($file,$record);
            $result[$record['status']]++;
        } catch (\Throwable $e) {
            $record['status']='failed';
            $record['error']=preg_match('/^(?:http_[1-5][0-9]{2}|configuration|transport|invalid_response)$/D',$e->getMessage())?$e->getMessage():'internal';
            clarity_write($file,$record);
            $result['failed']++;
            if ($observe!==null) $observe($scope,'failed',$record['error']);
            // Do not use more quota after authentication, quota or transport failures.
            $result['deferred']+=count(CLARITY_SCOPES)-array_search($scope,array_keys(CLARITY_SCOPES),true)-1;
            break;
        }
        if ($observe!==null) $observe($scope,$record['status'],null);
    }
    foreach (glob($dir.'/*.json')?:[] as $file) {
        if (preg_match('/^(\d+)-(overall|pages|devices)\.json$/D',basename($file),$m)&&(int)$m[1]<$slot-180) @unlink($file);
    }
    return $result;
}
function clarity_history(string $root,string $scope): array {
    if (!isset(CLARITY_SCOPES[$scope])) return [];
    $files=glob($root.'/clarity-snapshots/*-'.$scope.'.json')?:[];
    rsort($files,SORT_STRING);
    $out=[];
    foreach (array_slice($files,0,182) as $file) {
        $v=clarity_read($file);
        if (($v['version']??null)===1&&($v['scope']??null)===$scope) $out[]=$v;
    }
    return $out;
}
function clarity_value(array $row,string $field): string {
    if (!isset($row[$field])||!is_numeric($row[$field])) return '—';
    $v=(float)$row[$field];
    return number_format($v,in_array($field,['sessions','bots'],true)?0:1);
}
function render_analytics_clarity(string $root): void {
    ?><section class="panel"><div class="panel-heading"><h2>Microsoft Clarity</h2></div>
    <p class="small-muted">Trailing 24-hour snapshots · UTC collection times · twice daily. Windows overlap; values are not calendar-day totals and must not be summed. Percentages are Clarity-reported session incidence. Active time is the unconverted API value pending live verification.</p>
    <?php if (!clarity_enabled($root)): ?><p class="report-no-data">Not configured. Add the private Clarity API token on the server.</p><?php endif; ?>
    <form method="post" action="/admin/?page=analytics" class="report-refresh"><?=csrf_field()?>
      <input type="hidden" name="action" value="refresh_reports"><input type="hidden" name="module" value="analytics">
      <input type="hidden" name="section" value="clarity"><input type="hidden" name="refresh_clarity" value="1">
      <button class="secondary" type="submit">Refresh Clarity</button>
    </form>
    <p><a href="https://clarity.microsoft.com/projects/view/ztq3d2z28z/dashboard" target="_blank" rel="noopener noreferrer">Open Clarity dashboard</a></p></section>
    <?php foreach (CLARITY_SCOPES as $scope=>$dimension):
        $history=clarity_history($root,$scope);$latest=$history[0]??null;$valid=null;
        foreach ($history as $v) if (($v['status']??null)==='data') { $valid=$v;break; }
        ?><section class="panel"><div class="panel-heading"><h2><?=escape(['overall'=>'Site usability','pages'=>'By page','devices'=>'By device'][$scope])?></h2></div>
        <p class="small-muted">Latest attempt: <?=escape($latest?gmdate('Y-m-d H:i',(int)$latest['collected_at']).' UTC · '.$latest['status'].(isset($latest['error'])?' ('.$latest['error'].')':''):'Not collected')?></p>
        <?php if (!$valid): ?><p class="report-no-data">No usable report yet.</p><?php else: ?>
        <p class="small-muted">Showing snapshot ending <?=escape(gmdate('Y-m-d H:i',(int)$valid['collected_at']))?> UTC.<?php if (!empty($valid['limited'])): ?> Provider row limit reached; report may be incomplete.<?php endif; ?><?php if (!empty($valid['omitted'])): ?> Some dimension rows were excluded for privacy or scope.<?php endif; ?></p>
        <div class="table-scroll"><table><thead><tr><th><?=$scope==='pages'?'Page':($scope==='devices'?'Device':'Scope')?></th>
        <?php foreach (CLARITY_COLUMNS as $label): ?><th><?=escape($label)?></th><?php endforeach; ?></tr></thead><tbody>
        <?php $rows=$valid['rows'];uasort($rows,static fn($a,$b)=>($b['sessions']??-1)<=>($a['sessions']??-1));foreach ($rows as $label=>$row): ?><tr><td><?=escape((string)$label)?></td>
        <?php foreach (CLARITY_COLUMNS as $field=>$title): ?><td><?=escape(clarity_value($row,$field))?></td><?php endforeach; ?></tr><?php endforeach; ?>
        </tbody></table></div><?php endif; ?>
        <?php if ($scope==='overall'&&$history): ?><details class="job-fold"><summary>Snapshot history</summary><div class="table-scroll"><table><thead><tr><th>Window end (UTC)</th><th>Status</th><?php foreach (CLARITY_COLUMNS as $label): ?><th><?=escape($label)?></th><?php endforeach; ?></tr></thead><tbody>
        <?php foreach ($history as $v): ?><tr><td><?=escape(gmdate('Y-m-d H:i',(int)$v['collected_at']))?></td><td><?=escape($v['status'])?></td><?php foreach (CLARITY_COLUMNS as $field=>$title): ?><td><?=escape(clarity_value($v['rows']['Site']??[],$field))?></td><?php endforeach; ?></tr><?php endforeach; ?>
        </tbody></table></div></details><?php endif; ?></section><?php
    endforeach;
}

