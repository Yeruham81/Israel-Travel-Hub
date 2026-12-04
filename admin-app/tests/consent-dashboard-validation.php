<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/ConsentDashboard.php';

function consent_dashboard_check(bool $condition,string $label): void {
    if (!$condition) throw new \RuntimeException($label);
    echo "PASS: $label\n";
}
$now=new \DateTimeImmutable('2026-12-04T00:30:00+02:00');
$r=consent_dashboard_range([],$now);
consent_dashboard_check($r['from']==='2026-11-05'&&$r['to']==='2026-12-04'&&$r['days']===30,'Default 30 Israel calendar dates');
consent_dashboard_check($r['prior_from']==='2026-10-06'&&$r['prior_to']==='2026-11-04'&&$r['prior_end']===$r['start'],'Adjacent equal calendar comparison');
$r=consent_dashboard_range(['range'=>'yesterday'],$now);
consent_dashboard_check($r['from']==='2026-12-03'&&$r['to']==='2026-12-03'&&$r['start']==='2026-12-02 22:00:00'&&$r['end']==='2026-12-03 22:00:00','Local yesterday converts to UTC');
$r=consent_dashboard_range(['range'=>'365'],$now);
consent_dashboard_check($r['days']===365,'365-day preset includes today');
foreach ([['range'=>[]],['range'=>'invalid'],['range'=>'custom','from'=>'2026-02-30','to'=>'2026-12-01'],['from'=>'2026-12-03','to'=>'2026-12-05'],['from'=>'2025-01-01','to'=>'2026-12-04'],['from'=>'2026-12-04','to'=>'2026-12-03']] as $query) {
    $rejected=false;
    try { consent_dashboard_range($query,$now); } catch (\RuntimeException $e) { $rejected=true; }
    consent_dashboard_check($rejected,'Reject invalid date selection');
}
foreach (['2026-03-27'=>23,'2026-10-25'=>25] as $day=>$hours) {
    $r=consent_dashboard_range(['from'=>$day,'to'=>$day],$now);
    consent_dashboard_check(strtotime($r['end'].' UTC')-strtotime($r['start'].' UTC')===$hours*3600,'Israel DST day '.$day);
}
consent_dashboard_check(consent_percentage(0,0)===null&&consent_rate_text(null)==='—','No denominator means unavailable rate');
consent_dashboard_check(consent_percentage(2,3)===66.7&&consent_percentage(0,3)===0.0,'Correct percentage of recorded events');
consent_dashboard_check(consent_rate_delta(60.0,50.0)==='+10.0 pp vs previous period','Rate changes in percentage points');
consent_dashboard_check(consent_delta(5,0)==='No previous choices','No division by zero');
