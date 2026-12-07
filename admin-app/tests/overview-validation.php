<?php
declare(strict_types=1);

require_once __DIR__.'/../private/src/OverviewData.php';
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
