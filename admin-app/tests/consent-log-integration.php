<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/Core.php';
require_once dirname(__DIR__).'/private/src/ConsentLog.php';
require_once dirname(__DIR__).'/private/src/Views.php';

function consent_log_check(bool $ok,string $message): void {
    if (!$ok) throw new \RuntimeException($message);
    echo "PASS: $message\n";
}

$pdo=db();
$range=consent_dashboard_range(['from'=>'2026-06-10','to'=>'2026-06-10'],new \DateTimeImmutable('2026-12-04'));
$pdo->beginTransaction();
try {
    $insert=$pdo->prepare('INSERT INTO admin_consent_events (event_id,policy_version,analytics,external_content,marketing,advertising,consent_action,event_type,revoked_mask,source_path,recorded_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    for ($i=1;$i<=52;$i++) {
        $id=sprintf('bbbbbbbb-bbbb-4bbb-8bbb-%012d',$i);
        $legacy=$i===52;
        $withdrawn=$i===1;
        $insert->execute([$id,$legacy?'=legacy':'2026-12-v1',$withdrawn?0:1,0,0,0,$legacy?null:'custom',
            $legacy?null:($withdrawn?'withdrawal':'initial'),$legacy?null:($withdrawn?1:0),
            $legacy?'/old-private-path/':'/airport-transfers/','2026-06-10 10:00:00']);
    }
    $all=consent_log_filters(['size'=>'25']);
    $first=consent_log_page($pdo,$range,$all);
    $last=consent_log_page($pdo,$range,array_replace($all,['p'=>3]));
    consent_log_check($first['total']===52&&$first['pages']===3&&count($first['rows'])===25&&count($last['rows'])===2,'Stable pagination with equal timestamps');
    consent_log_check($first['rows'][0]['consent_action']===null&&$first['rows'][0]['source_path']===null,'Legacy source path hidden');
    $oldest=consent_log_page($pdo,$range,consent_log_filters(['sort'=>'oldest']));
    consent_log_check($oldest['rows'][0]['event_type']==='withdrawal','Oldest-first sorting uses stable tie-break');
    $filtered=consent_log_filters(['choice'=>'custom','event_type'=>'withdrawal','category'=>'analytics','decision'=>'withdrawn','policy'=>'2026-12-v1','q'=>'airport']);
    consent_log_check(consent_log_total($pdo,$range,$filtered)===1,'Combined action, type, category, policy and source filters');
    consent_log_check(consent_log_total($pdo,$range,consent_log_filters(['category'=>'analytics','decision'=>'denied']))===1,'Denied category filter');
    consent_log_check(consent_log_total($pdo,$range,consent_log_filters(['q'=>'old-private']))===0,'Legacy source is not searchable');
    consent_log_check(consent_log_total($pdo,$range,consent_log_filters(['choice'=>'unknown']))===1,'Unknown action filter');
    foreach ([['sort'=>'invalid'],['choice'=>[]],['category'=>'analytics'],['q'=>'%'],['p'=>'-1'],['size'=>'500']] as $invalid) {
        $rejected=false;try {consent_log_filters($invalid);} catch (\RuntimeException $e) {$rejected=true;}
        consent_log_check($rejected,'Reject invalid filter or pagination');
    }
    $owner=['id'=>1,'role'=>'owner'];$viewer=['id'=>2,'role'=>'viewer'];
    consent_log_check(consent_log_can_export($owner)&&consent_log_can_export(['role'=>'admin'])&&!consent_log_can_export($viewer)&&!consent_log_can_export(['role'=>'editor'])&&!consent_log_can_export(['role'=>'owner','must_change_password'=>1]),'Owner and admin export only');
    $rejected=false;try {consent_log_export_rows($pdo,$viewer,$range,$all);} catch (\RuntimeException $e) {$rejected=true;}
    consent_log_check($rejected,'Viewer export denied at data access layer');
    $rows=consent_log_export_rows($pdo,$owner,$range,$all);
    $csv=fopen('php://temp','w+b');$count=write_consent_log_csv($csv,$rows);rewind($csv);$text=stream_get_contents($csv);fclose($csv);
    consent_log_check($count===52&&str_starts_with($text,"\xEF\xBB\xBF")&&str_contains($text,"'=legacy")&&!str_contains($text,'old-private-path')&&!str_contains($text,'bbbbbbbb-bbbb'),'CSV exports all filtered rows safely without internal IDs or legacy paths');
    consent_log_check(count(consent_log_export_rows($pdo,$owner,$range,$filtered))===1,'CSV uses same combined filters');
    ob_start();render_consent_log($owner,$range,['size'=>'25']);$html=ob_get_clean();
    consent_log_check(str_contains($html,'Showing 1–25 of 52')&&str_contains($html,'Export filtered CSV')&&str_contains($html,'Next')&&!str_contains($html,'old-private-path'),'Owner log renders pagination and export');
    consent_log_check(preg_match('/<details[^>]*id="consent-log"\s*>/',$html)===1,'Consent log closed by default');
    consent_log_check(str_contains($html,'consent_open=log')&&str_contains($html,'name="consent_open" value="log"'),'Log navigation preserves open state');
    ob_start();render_consent_log($owner,$range,['consent_open'=>'log','size'=>'25']);$html=ob_get_clean();
    consent_log_check(preg_match('/<details[^>]*id="consent-log"\s+open>/',$html)===1,'Filtered log opens');
    ob_start();render_consent_log($viewer,$range,[]);$html=ob_get_clean();
    consent_log_check(!str_contains($html,'Export filtered CSV')&&str_contains($html,'Consent log'),'Viewer can read but cannot export');
} finally {$pdo->rollBack();}
