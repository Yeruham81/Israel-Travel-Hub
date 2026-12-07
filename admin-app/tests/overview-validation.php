<?php
declare(strict_types=1);

require_once __DIR__.'/../private/src/OverviewViews.php';
require_once __DIR__.'/../private/src/SeoIndexInspection.php';

use function ITH\Admin\{overview_range,overview_collect,overview_result,overview_attempt,overview_index_summary,role_allows};

function overview_check(bool $ok,string $message): void {
    if(!$ok){fwrite(STDERR,"FAIL: ".$message."\n");exit(1);}
}
$now=new DateTimeImmutable('2026-12-07T23:30:00Z');
$r=overview_range([],$now);
overview_check($r['preset']==='7'&&$r['from']==='2026-12-02'&&$r['to']==='2026-12-08'&&$r['prior_from']==='2026-11-25'&&$r['prior_to']==='2026-12-01','Israel-local calendar and adjacent equal period');
overview_check($r['start']==='2026-12-01 22:00:00'&&$r['end']==='2026-12-08 22:00:00','Half-open UTC interval');
foreach(['today'=>1,'7'=>7,'30'=>30,'90'=>90] as $preset=>$days)
    overview_check(overview_range(['period'=>(string)$preset],$now)['days']===$days,'Bounded preset '.$preset);
foreach([[],['7'],null,'-1','366','custom'] as $bad)
    overview_check(overview_range(['period'=>$bad],$now)['preset']==='7','Invalid preset safely defaults');
$dst=overview_range(['period'=>'today'],new DateTimeImmutable('2026-03-27T12:00:00Z'));
overview_check(strtotime($dst['end'].' UTC')-strtotime($dst['start'].' UTC')===23*3600,'DST day is 23 hours, not a fixed 24-hour interval');

$modules=['analytics','affiliate','inbox','consents','redirects','seo','content','pricing','jobs','backups','users','audit'];
foreach(['owner','admin','editor','viewer'] as $role) {
    $called=[];$readers=[];
    foreach($modules as $module) $readers[$module]=static function($user,$range,$clock)use(&$called,$module){
        $called[]=$module;
        if($module==='inbox') throw new RuntimeException('private fixture secret');
        return overview_result('available',['measured'=>0]);
    };
    $out=overview_collect(['role'=>$role],[],$now,$readers);
    $expected=array_values(array_filter($modules,static fn($m)=>role_allows($role,$m)));
    overview_check($called===$expected&&array_keys($out['sections'])===$expected,'Permission checked before collection: '.$role);
    overview_check($out['sections']['inbox']===overview_result('unknown'),'A failing source is isolated');
    foreach($out['sections'] as $key=>$section) if($key!=='inbox')
        overview_check($section===overview_result('available',['measured'=>0]),'Measured zero preserved: '.$key);
    overview_check(!str_contains(json_encode($out),'private fixture secret'),'No exception details exposed');
}
foreach([['role'=>'invalid'],['role'=>'owner','must_change_password'=>true]] as $user){
    $called=false;
    try {
        overview_collect($user,[],$now,['inbox'=>static function()use(&$called){$called=true;return overview_result('available');}]);
        overview_check(false,'Unauthorized collection rejected');
    } catch(RuntimeException $e) {overview_check(!$called,'No unauthorized read');}
}
overview_check(overview_attempt(static fn()=>throw new RuntimeException('secret'))===overview_result('unknown'),'Exception is not zero');
overview_check(overview_index_summary(null,['/'],$now->getTimestamp())===overview_result('unknown'),'Missing index snapshot is unknown');
$t=$now->getTimestamp();
$index=overview_index_summary(['rows'=>[
    '/'=>['checked_at'=>$t-60,'verdict'=>'PASS'],
    '/stale/'=>['checked_at'=>$t-172801,'verdict'=>'FAIL'],
    '/excluded/'=>['checked_at'=>$t-60,'verdict'=>'NEUTRAL'],
    '/error/'=>['checked_at'=>$t-60,'verdict'=>'FAIL'],
    '/removed/'=>['checked_at'=>$t-60,'verdict'=>'PASS'],
]],['/','/stale/','/excluded/','/error/','/unchecked/'],$t);
overview_check($index['state']==='partial'&&$index['data']===['indexed'=>1,'excluded'=>1,'error'=>1,'unknown'=>0,'unchecked'=>1,'stale'=>1],
    'Only current sitemap, fresh verified observations, missing and stale kept separate');
echo "PASS: Overview ranges, permission isolation, zero versus unknown, source failures and index freshness\n";


// A renderer fixture, without any DB, network or credentials.
$range=overview_range(['period'=>'7'],$now);
$dates=ITH\Admin\analytics_chart_dates($range['from'],$range['to']);
$previous=ITH\Admin\analytics_chart_dates($range['prior_from'],$range['prior_to']);
$daily=[];$old=[];
foreach($dates as $i=>$day) {
    $daily[$day]=['sessions'=>$i===0?'0':'20','screenPageViews'=>'30'];
    $old[$previous[$i]]=['sessions'=>'10','screenPageViews'=>'20'];
}
$report=['source'=>'ga4','label'=>'Google Analytics 4',
    'summary'=>['days'=>7,'data'=>6,'totals'=>['sessions'=>'100','screenPageViews'=>'180'],'daily'=>$daily],
    'previous'=>['daily'=>$old],'settled_through'=>$dates[3]];
// Today's date and one other recent date are missing, but settled days are complete.
unset($report['summary']['daily'][$dates[5]],$report['summary']['daily'][$dates[6]]);
$report['summary']['data']=5;$report['summary']['totals']=['sessions'=>'80','screenPageViews'=>'150'];
$section=overview_result('partial',['comparison_eligible'=>true,'reports'=>[overview_result('partial',$report)+['source'=>'ga4']]]);
$delta=ITH\Admin\overview_settled_delta($section,$report,$range,'sessions');
overview_check($delta===['value'=>'+50.0%','days'=>4],'Only equal settled dates compared, measured zero included');
$gap=$report;unset($gap['summary']['daily'][$dates[1]]);
overview_check(ITH\Admin\overview_settled_delta($section,$gap,$range,'sessions')===null,'Missing settled date prevents percentage');
$gap=$report;unset($gap['previous']['daily'][$previous[1]]);
overview_check(ITH\Admin\overview_settled_delta($section,$gap,$range,'sessions')===null,'Missing prior date prevents percentage');
$gap=$report;foreach($previous as $day)$gap['previous']['daily'][$day]['sessions']='0';
overview_check(ITH\Admin\overview_settled_delta($section,$gap,$range,'sessions')===null,'No percent growth from zero denominator');
$clipped=$section;$clipped['data']['comparison_eligible']=false;
overview_check(ITH\Admin\overview_settled_delta($clipped,$report,$range,'sessions')===null,'Attribution cutoff prohibits full comparison');
$today=overview_range(['period'=>'today'],$now);
overview_check(ITH\Admin\overview_settled_delta($section,$report,$today,'sessions')===null,'Provisional today has no comparison');
$inbox=overview_result('available',['counts'=>['selected'=>0,'today'=>0,'total'=>0],'recent'=>[]]);
$affiliate=overview_result('not_configured');
ob_start();ITH\Admin\render_overview_performance(['range'=>$range,'sections'=>['analytics'=>$section,'affiliate'=>$affiliate,'inbox'=>$inbox]]);$html=ob_get_clean();
overview_check(str_contains($html,'period=7" aria-current="page"')&&str_contains($html,'period=90'),'Period presets and selected state');
overview_check(str_contains($html,'Sessions')&&str_contains($html,'Page views')&&str_contains($html,'Google clicks')&&str_contains($html,'TP paid profit'),'Owner business KPI labels');
overview_check(str_contains($html,'5/7 days with data')&&str_contains($html,'+50.0%')&&str_contains($html,'4 settled days'),'Coverage and settled comparison explicitly labeled');
overview_check(str_contains($html,'>0</strong>')&&str_contains($html,'>—</strong>')&&str_contains($html,'Not configured'),'Recorded zero and unavailable values differ');
overview_check(str_contains($html,'report-plot')&&str_contains($html,'from=2026-12-02&amp;to=2026-12-08'),'Chart and period-preserving destination');
ob_start();ITH\Admin\render_overview_performance(['range'=>$range,'sections'=>['inbox'=>$inbox]]);$viewer=ob_get_clean();
overview_check(str_contains($viewer,'Enquiries')&&!str_contains($viewer,'Google clicks')&&!str_contains($viewer,'TP paid profit')&&!str_contains($viewer,'report-plot'),'Restricted user renders only permitted performance cards');
$called=[];$readers=['inbox'=>static function()use(&$called){$called[]='inbox';return overview_result('available');},
    'seo'=>static function()use(&$called){$called[]='seo';return overview_result('available');}];
$limited=overview_collect(['role'=>'owner'],[],$now,$readers,['inbox']);
overview_check($called===['inbox']&&array_keys($limited['sections'])===['inbox'],'Unused modules are not loaded');
echo "PASS: Overview performance cards, settled comparisons, zero/missing data and restricted rendering\n";
