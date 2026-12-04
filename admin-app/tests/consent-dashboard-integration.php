<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/Core.php';
require_once __DIR__.'/consent-dashboard-validation.php';
$pdo=db();
$pdo->beginTransaction();
try {
    $pdo->exec('DELETE FROM admin_consent_events');
    $insert=$pdo->prepare('INSERT INTO admin_consent_events (event_id,policy_version,analytics,external_content,marketing,advertising,consent_action,event_type,revoked_mask,recorded_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
    $fixtures=[
        ['2026-12-02 21:59:59',1,1,1,1,'accept_all','initial',0],
        ['2026-12-02 22:00:00',1,1,1,1,'accept_all','initial',0],
        ['2026-12-03 10:00:00',0,0,0,0,'essential_only','withdrawal',15],
        ['2026-12-03 21:59:59',1,0,1,0,'custom','change',0],
        ['2026-12-03 12:00:00',1,0,0,0,null,null,null],
        ['2026-12-03 22:00:00',0,0,0,0,'custom','renewal',0],
        ['2026-12-04 22:00:00',1,1,1,1,'accept_all','initial',0],
    ];
    foreach ($fixtures as $i=>[$date,$a,$e,$m,$ad,$action,$type,$mask]) {
        $id=sprintf('aaaaaaaa-aaaa-4aaa-8aaa-%012d',$i+1);
        $insert->execute([$id,'test',$a,$e,$m,$ad,$action,$type,$mask,$date]);
    }
    $now=new \DateTimeImmutable('2026-12-05T12:00:00+02:00');
    $range=consent_dashboard_range(['from'=>'2026-12-03','to'=>'2026-12-04'],$now);
    $data=consent_dashboard_load($pdo,$range);
    $t=$data['totals'];
    consent_dashboard_check($t['total']===5&&$t['classified']===4&&$t['unknown']===1,'Selected period includes legacy choice, excludes boundary events');
    consent_dashboard_check($t['accept_all']===1&&$t['essential_only']===1&&$t['custom']===2,'Button outcomes distinct from flags');
    consent_dashboard_check($t['analytics']===3&&$t['marketing']===2&&$t['advertising']===1,'Category totals include legacy flags');
    consent_dashboard_check($t['withdrawal']===1&&$t['revoked_analytics']===1&&$t['revoked_advertising']===1,'Withdrawal category bitmask counted');
    consent_dashboard_check($data['daily']['2026-12-03']['total']===4&&$data['daily']['2026-12-04']['total']===1,'UTC boundary mapped to local day');
    consent_dashboard_check($data['previous']['total']===1&&$data['previous']['accept_all']===1,'Previous period uses same calendar length');
    $empty=consent_dashboard_load($pdo,consent_dashboard_range(['from'=>'2026-11-01','to'=>'2026-11-03'],$now));
    consent_dashboard_check($empty['totals']['total']===0&&count($empty['daily'])===3&&$empty['daily']['2026-11-02']['total']===0,'Empty date range retains daily buckets without fake events');
    $long=consent_dashboard_load($pdo,consent_dashboard_range(['range'=>'365'],$now));
    consent_dashboard_check(count($long['daily'])===365&&$long['totals']['total']===7,'Full retention range query executes');
    ob_start();render_consent_statistics($data,$range);$html=ob_get_clean();
    consent_dashboard_check(str_contains($html,'Consent by category')&&str_contains($html,'50.0%')&&str_contains($html,'60.0%')&&str_contains($html,'legacy choices')&&str_contains($html,'Consent choices by day'),'Dashboard renders rates with correct denominators');
    ob_start();render_consent_statistics($empty,$range);$html=ob_get_clean();
    consent_dashboard_check(str_contains($html,'No consent choices recorded')&&!str_contains($html,'0.0%'),'Empty dashboard does not imply measured zero rates');
} finally { $pdo->rollBack(); }
