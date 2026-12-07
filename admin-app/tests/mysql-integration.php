<?php
declare(strict_types=1);
namespace ITH\Admin;

require dirname(__DIR__) . '/private/src/Core.php';
require dirname(__DIR__) . '/private/src/Auth.php';
require dirname(__DIR__) . '/private/src/Actions.php';
require dirname(__DIR__) . '/private/src/Operations.php';
require dirname(__DIR__) . '/private/src/Ingestion.php';
require dirname(__DIR__) . '/private/src/Views.php';
require dirname(__DIR__) . '/private/src/Turnstile.php';
require dirname(__DIR__) . '/private/src/PriceRegistry.php';

function check(bool $value, string $message): void {
    if (!$value) { fwrite(STDERR, "FAIL: $message\n"); exit(1); }
}
session_start_securely();
$owner = query_one('SELECT * FROM admin_users WHERE username = ?', ['siteowner']);
check((bool)$owner, 'Owner was initialized');
check(password_verify('Test-Only-Secure-Passphrase-123!', $owner['password_hash']), 'Owner password is hashed');
check(login('siteowner', 'Test-Only-Secure-Passphrase-123!'), 'Correct login works');
check(!login('siteowner', 'bad-password'), 'Wrong password is rejected');
$identity = current_user();
check((bool)$identity && $identity['role'] === 'owner', 'Owner session is verified');

create_user((int)$owner['id'], 'temporaryeditor', 'Another-Secure-Test-Password-1234', 'editor');
$editor = query_one('SELECT * FROM admin_users WHERE username = ?', ['temporaryeditor']);
check((bool)$editor && $editor['role'] === 'editor', 'Owner can create editor');
update_user((int)$owner['id'], (int)$editor['id'], 'viewer', false);
$editor = query_one('SELECT * FROM admin_users WHERE id = ?', [$editor['id']]);
check($editor['role'] === 'viewer' && (int)$editor['active'] === 0, 'Owner can disable access');

$ownerId=(int)$owner['id'];
function account_rejected(callable $fn): bool { try { $fn(); return false; } catch (\RuntimeException $e) { return true; } }
check(account_rejected(fn()=>update_user($ownerId,$ownerId,'viewer',false)),'Owner cannot disable or demote own account');
create_user($ownerId,'secondowner','Temporary-Owner-Password-123','owner','Second Owner','owner2@example.com');
$second=query_one('SELECT * FROM admin_users WHERE username=?',['secondowner']);$secondId=(int)$second['id'];
check($second['role']==='owner'&&(int)$second['must_change_password']===1&&$second['email']==='owner2@example.com','Second owner created with optional profile and temporary password');
check(account_rejected(fn()=>create_user($ownerId,'SECONDOWNER','Another-Password-12345','admin')),'Duplicate username rejected');
check(login('secondowner','Temporary-Owner-Password-123'),'Second owner can sign in');
check((bool)current_user()['must_change_password'],'Temporary password gate flag');
check(account_rejected(fn()=>create_user($secondId,'premature','Another-Password-12345','admin')),'Pending owner cannot manage accounts');
check(account_rejected(fn()=>change_user_password($secondId,$secondId,'Temporary-Owner-Password-123')),'Temporary password cannot be reused');
change_user_password($secondId,$secondId,'Personal-Owner-Password-456');
check(current_user()['role']==='owner'&&!(bool)current_user()['must_change_password'],'Second owner retains full access after personal password change');
check(!login('secondowner','Temporary-Owner-Password-123'),'Temporary password no longer works');
create_user($secondId,'testadministrator','Temporary-Admin-Password-123','admin');
$admin=query_one('SELECT * FROM admin_users WHERE username=?',['testadministrator']);$adminId=(int)$admin['id'];
check(login('testadministrator','Temporary-Admin-Password-123'),'Administrator signs in');
change_user_password($adminId,$adminId,'Personal-Admin-Password-456');
check(current_user()['role']==='admin'&&!role_allows('admin','users'),'Administrator has limited role');
check(account_rejected(fn()=>create_user($adminId,'unauthorized','Another-Password-12345','owner')),'Administrator cannot create owner even through direct function');
$adminSession=$_SESSION;
check(login('siteowner','Test-Only-Secure-Passphrase-123!'),'Original owner remains accessible');
revoke_user_sessions($ownerId,$adminId);
$ownerSession=$_SESSION;$_SESSION=$adminSession;
check(current_user()===null,'Revoked administrator session is invalid');
$_SESSION=$ownerSession;
change_user_password($ownerId,$secondId,'Reset-Owner-Password-789');
check(login('secondowner','Reset-Owner-Password-789')&&(bool)current_user()['must_change_password'],'Other owner can reset password with mandatory change');
change_user_password($secondId,$secondId,'Final-Owner-Password-999');
check(login('siteowner','Test-Only-Secure-Passphrase-123!'),'Original owner still signs in after second owner reset');
check(!login('testadministrator','incorrect-password'),'Failed login rejected');
check(in_array('login_failed',array_column(user_activity($adminId),'action'),true),'Known-account failed login recorded without credentials');
archive_user($ownerId,$adminId);
$archived=query_one('SELECT * FROM admin_users WHERE id=?',[$adminId]);
check($archived['deleted_at']!==null&&(int)$archived['active']===0&&!login('testadministrator','Personal-Admin-Password-456'),'Archived account cannot sign in');
check(in_array('archive',array_column(user_activity($adminId),'action'),true),'Archived identity retains activity history');
check(account_rejected(fn()=>archive_user($ownerId,$ownerId)),'Self deletion rejected');
$identity=current_user();$_GET=['page'=>'users','account'=>(string)$secondId];
ob_start();render_users($identity);$usersHtml=ob_get_clean();
check(str_contains($usersHtml,'<th>Created</th>')&&str_contains($usersHtml,'<th>Last sign-in</th>')&&str_contains($usersHtml,'<th>Time</th>')&&!str_contains($usersHtml,'(Israel)'), 'Users timestamp labels omit Israel');
check(str_contains($usersHtml,'secondowner')&&str_contains($usersHtml,'Revoke all sessions')&&str_contains($usersHtml,'Recent account activity')&&!str_contains($usersHtml,'Final-Owner-Password-999'),'Account UI shows controls but never credentials');
$_GET=[];
$input = [
    'requestId' => '19e1a26c-2a3f-488c-a809-77373cf73f12',
    'sourcePath' => '/travel-blog/uber-in-israel/',
    'sourceTitle' => 'Uber in Israel',
    'request' => ['kind' => 'contact', 'fields' => [
        'name' => 'Demo', 'email' => 'demo@example.com',
        'message' => 'Pickup from Ben Gurion',
        'passengers' => 3,
        'luggage' => ['2 suitcases', '1 backpack'],
    ]],
];
$originalBody="Name: Demo\nMessage: Pickup from Ben Gurion\nLuggage: 2 suitcases\n<script>alert(1)</script>";
check(record_accepted_enquiry($input, 'Enquiry subject', $originalBody), 'Server-side inbox accepts validated records');
check(record_accepted_enquiry($input, 'Enquiry subject', 'Test-only enquiry body'), 'Idempotent enquiry retry');
check(query_count('admin_enquiries') === 1, 'Retry does not duplicate inbox record');
$stored = query_one('SELECT id,source_path,source_title,payload_json FROM admin_enquiries WHERE request_id = ?', [$input['requestId']]);
check($stored !== null && $stored['source_title'] === 'Uber in Israel', 'Original source page title saved');
check($stored['source_path'] === '/travel-blog/uber-in-israel/', 'Original source URL saved');
check(str_contains((string)$stored['payload_json'], 'Pickup from Ben Gurion'), 'All submitted fields retained');
$_GET = ['page' => 'inbox', 'id' => (string)$stored['id']];
ob_start();
render_inbox($identity);
$detail = ob_get_clean();
check(str_contains($detail,'Original submitted message') && str_contains($detail,'Pickup from Ben Gurion'),'Legacy direct link displays original body');
check(!str_contains($detail,'Submitted form fields') && !str_contains($detail,'detail-grid'),'No duplicated fields in legacy view');
check(str_contains($detail,'&lt;script&gt;alert(1)&lt;/script&gt;') && !str_contains($detail,'<script>alert(1)</script>'),'Legacy body is escaped');
check(inbox_message($stored['id'])===['id'=>(int)$stored['id'],'subject'=>'Enquiry subject','body'=>$originalBody],'Modal endpoint reads only original message and subject');
check(inbox_message('invalid')===null && inbox_message(-1)===null && inbox_message(['1'])===null,'Reject malformed message IDs');
$_GET = ['page' => 'inbox', 'kind' => 'contact', 'sort' => 'oldest', 'q' => 'Pickup from Ben Gurion'];
ob_start();
render_inbox($identity);
$listing = ob_get_clean();
check(str_contains($listing, '<th>Received</th>') && !preg_match('/Israel (?:local )?time|Received \\(Israel\\)/i', $listing), 'Inbox list and statistics omit timezone labels');
check(str_contains($listing, 'Enquiry subject') && str_contains($listing, 'Uber in Israel'), 'Searchable list shows form source');
check(!str_contains($detail, 'Save internal status'), 'No CRM status editor');
check(str_contains($listing,'data-message-open="'.(int)$stored['id'].'"') && str_contains($listing,'id="inbox-message-dialog"'),'Message opens accessible same-page dialog');
check(substr_count($listing,'<dialog')===1 && !str_contains($listing,'Submitted form fields'),'Single shared modal without duplicate fields');
check(!str_contains($listing,'alert(1)') && !str_contains($listing,'2 suitcases'),'Full message bodies not embedded in list HTML');
check(str_contains($listing,'Export filtered CSV'),'Owner export available');
ob_start();
render_header('Messages',$identity,'inbox');
$inboxHeader=ob_get_clean();
check(!str_contains($inboxHeader,'set_turnstile'),'Account topbar has no Turnstile control');
check(turnstile_mode()==='off' && str_contains($listing,'<span>Enable Turnstile</span> <span>spam protection</span>'),'Spam protection defaults off with descriptive two-line control');
check(str_contains($listing,'class="turnstile-status" data-mode="off"') && str_contains($listing,'class="turnstile-status-dot" aria-hidden="true"'),'Disabled state includes status indicator');
$statGrid=strpos($listing,'class="stat-grid compact"');
$lastCard=strpos($listing,'Last 30 days',$statGrid);
$toggle=strpos($listing,'class="inbox-spam-protection"');
$statistics=strpos($listing,'class="panel report-status inbox-statistics"');
check($statGrid!==false && $lastCard!==false && $toggle!==false && $statistics!==false && $statGrid<$lastCard && $lastCard<$toggle && $toggle<$statistics && substr_count($listing,'class="inbox-spam-protection"')===1,'Single Turnstile control follows four summary cards before detailed statistics');
ob_start();
render_inbox(array_replace($identity,['role'=>'viewer']));
$viewerListing=ob_get_clean();
check(!str_contains($viewerListing,'set_turnstile'),'Viewer does not see Turnstile control');
check(!turnstile_ready(),'No production keys or deployment markers in CI');
try { turnstile_write_mode(['role'=>'viewer','id'=>1],true); check(false,'Viewer cannot change spam protection'); } catch (\RuntimeException $e) {}
try { turnstile_write_mode($identity,true); check(false,'Owner cannot enable before installation'); } catch (\RuntimeException $e) {}
check(turnstile_mode()==='off','Failed activation leaves forms unchanged');
check(strpos($listing,'class="inbox-filters"') < strpos($listing,'id="inbox-delete-form"'),'Filters directly precede message table');
check(strpos($listing,'class="inbox-list-footer"') > strpos($listing,'id="inbox-delete-form"'),'List controls are below message table');
check(strpos($listing,'Export filtered CSV') > strpos($listing,'class="inbox-list-footer"'),'Export is in the footer');
check(strpos($listing,'class="inbox-page-size"') > strpos($listing,'class="inbox-list-footer"'),'Page size is in the footer');
check(str_contains($listing,'form="inbox-delete-form"'),'Footer deletion submits the existing secured selection form');
check(str_contains($listing,'name="size" value="25"'),'Filters preserve page size');
$footer=substr($listing,strpos($listing,'class="inbox-list-footer"'));
check(str_contains($footer,'name="q" value="Pickup from Ben Gurion"'),'Footer forms preserve search');
check(str_contains($footer,'name="sort" value="oldest"'),'Footer forms preserve sort');
check(array_sum(inbox_statistics()['daily'])===1,'Daily counts include archived message');
$statistics=inbox_statistics();
check(count($statistics['daily'])===30,'Statistics retain the 30-day window');
check(count($statistics['sources'])===1 && (int)$statistics['sources'][0]['n']===1,'Source ranking includes archived message');
check(array_keys($statistics)===['daily','sources'],'Statistics only query chart and source ranking');
check(str_contains($listing,'class="report-chart inbox-daily-chart"') && str_contains($listing,'class="report-chart inbox-top-sources"'),'Statistics contain exactly the requested chart and ranking panels');
check(substr_count($listing,'class="report-chart inbox-')===2,'Exactly two statistics sub-panels');
check(strpos($listing,'Messages per day')<strpos($listing,'Top 10 source pages'),'Daily chart precedes source ranking');
check(str_contains($listing,'</svg>'."\n".'          <p class="inbox-chart-note">Deleted messages are excluded.</p>') && !str_contains($listing,'independent of the table filters'),'Short exclusion note appears immediately below chart');
check(!str_contains($listing,'By form type') && !str_contains($listing,'Daily counts') && !str_contains($listing,'Email delivery (technical)'),'Removed redundant statistics are not rendered');
check(count(enquiry_export_rows($identity,['q'=>'Pickup from Ben Gurion']))===1,'Export uses same search filters');
check(count(enquiry_export_rows($identity,['q'=>'not present in fixture']))===0,'Export excludes nonmatching messages');
$denied=false;try{enquiry_export_rows(['role'=>'viewer'],[]);}catch(\RuntimeException $e){$denied=true;}
check($denied,'Viewer cannot export personal data');
$csv=fopen('php://temp','w+');
write_enquiries_csv($csv,enquiry_export_rows($identity,[]));
rewind($csv);$csvText=stream_get_contents($csv);fclose($csv);
check(str_starts_with($csvText,"\xEF\xBB\xBF") && str_contains($csvText,'Pickup from Ben Gurion'),'Unicode CSV includes original fields');
check(!str_contains(strtok($csvText,"\n"),'(Israel time)'), 'CSV timestamp heading omits Israel');
foreach(['=1+1',' +formula','-2','@SUM','	hello'] as $danger) check(str_starts_with(inbox_csv_cell($danger),"'"),'CSV formula guarded');
check(inbox_csv_cell('ordinary text')==='ordinary text','Ordinary text preserved');
check(str_contains($listing, 'Delete selected'), 'Owner can delete using list selection');
check(inbox_filters(['sort'=>'invalid','size'=>'999','from'=>'2026-02-30'])['sort']==='newest', 'Reject untrusted sorting');
check(inbox_filters(['from'=>'2026-02-30'])['from']==='', 'Reject invalid dates');
try { delete_enquiries(['role'=>'viewer','id'=>1], [$stored['id']]); check(false,'Viewer deletion rejected'); } catch (\RuntimeException $e) {}
check(query_count('admin_enquiries')===1,'Rejected deletion preserves message');
check(delete_enquiries($identity, [$stored['id'], $stored['id']])===1,'Permanent deletion deduplicates selection');
check(query_count('admin_enquiries')===0,'Deleted message excluded from archive totals');
check(inbox_message($stored['id'])===null,'Deleted messages are unavailable to the modal');
check(array_sum(inbox_statistics()['daily'])===0 && count(enquiry_export_rows($identity,[]))===0,'Deletion excluded from statistics and CSV');
$_GET = [];



 // Exercise archive-before-provider without sending any real email.
 $draft = ['subject'=>'Test-only subject','text'=>'Test-only body'];
 foreach (['contact','transfer','driver','shore'] as $index=>$kind) {
     $new = $input;
     $new['requestId'] = sprintf('19e1a26c-2a3f-488c-a809-77373cf73f%02d', 20+$index);
     $new['request']['kind'] = $kind;
     if ($kind === 'shore') $new['request']['portId'] = 'haifa';
     $new['website'] = 'not archived';
     $calls=0;
     $result=send_with_enquiry_archive($new,$draft,function(array $d,string $key) use ($new,&$calls,$kind): array {
         $calls++;
         $row=query_one('SELECT delivery_status,payload_json FROM admin_enquiries WHERE request_id=?',[$new['requestId']]);
         check($row !== null && $row['delivery_status']==='pending','Archive is stored before provider runs');
         check(!str_contains($row['payload_json'],'not archived'),'Honeypot excluded from archive');
         return $kind==='shore' ? ['error'=>'BREVO_TIMEOUT'] : ['accepted'=>true];
     },'test-only-key');
     check($calls===1,'Provider called exactly once by archive wrapper');
     $row=query_one('SELECT id,delivery_status,kind FROM admin_enquiries WHERE request_id=?',[$new['requestId']]);
     check($row['kind']===$kind && $row['delivery_status']===($kind==='shore'?'BREVO_TIMEOUT':'accepted'),'Delivery outcome persisted for each form kind');
     check($kind==='shore'?($result['error']??'')==='BREVO_TIMEOUT':($result['accepted']??false)===true,'Original provider response preserved');
     check(delete_enquiries($identity,[$row['id']])===1,'Test archive cleanup');
 }
 $bad = $input; $bad['requestId']='invalid-reference';
 $calls=0;
 $result=send_with_enquiry_archive($bad,$draft,function() use (&$calls): array { $calls++; return ['accepted'=>true]; },'test-only-key');
 check($calls===1 && $result===['accepted'=>true],'Archive refusal does not suppress existing email delivery');
 check(query_count('admin_enquiries')===0,'No test messages remain');

// Verify current canonical amounts, direct save audit records and historical preservation.
require_once dirname(__DIR__).'/private/src/FareViews.php';
$catalog=airport_starting_fare_registry();
$canonical=fare_decode_registry(file_get_contents(dirname(__DIR__).'/private/src/airport-fares.json'));
check(count($catalog)===11&&array_map(static fn($r)=>$r['amount'],$catalog)===$canonical,'Exact canonical fare registry');
check(fare_amount('650')===650&&account_rejected(fn()=>fare_amount('-50')),'Whole positive ILS amount validation');
check(account_rejected(fn()=>fare_record('arbitrary-new-route')),'Unregistered route rejected');
$baseline=$canonical['jerusalem'];$next=$baseline===600?650:600;$commit=str_repeat('d',40);
audit((int)$owner['id'],'save_draft','pricing','jerusalem',['proposed_amount'=>$next]);
check(!isset(fare_last_saves()['jerusalem']),'Historical drafts are not source saves');
audit((int)$owner['id'],'fare_saved','pricing','jerusalem',['old_amount'=>$baseline,'new_amount'=>$next,'commit'=>$commit]);
$last=fare_last_saves();
check($last['jerusalem']['amount']===$next&&$last['jerusalem']['commit']===$commit&&$last['jerusalem']['by']!=='','Last fare save read from audit with actor and time');
$record=query_one("SELECT * FROM admin_audit WHERE action='fare_saved' AND item_id='jerusalem' ORDER BY id DESC LIMIT 1");
$safe=audit_safe_details($record);
check($safe['old_amount']===(string)$baseline&&$safe['new_amount']===(string)$next&&$safe['commit']===$commit,'Audit safe details retain exact before and after prices');
audit((int)$owner['id'],'fare_save_failed','pricing',null,['status'=>'failed']);
check(fare_last_saves()['jerusalem']['commit']===$commit,'Failed save does not replace successful update metadata');
$fixtureSnapshot=['commit'=>str_repeat('a',40),'amounts'=>$canonical,'verified_at'=>gmdate('Y-m-d\TH:i:s\Z',time()-60)];
ob_start();render_fare_table($identity,$fixtureSnapshot,$last,true);$priceHtml=ob_get_clean();
check(str_contains($priceHtml,'Jerusalem')&&str_contains($priceHtml,'Saved fare')&&str_contains($priceHtml,'₪'.number_format($next))&&!str_contains($priceHtml,'data-fares-form'),'Saved fare distinguished from verified price');
check(!str_contains($priceHtml,'Save draft')&&!str_contains($priceHtml,'Export approved'),'Old fare controls removed');
check(!function_exists(__NAMESPACE__.'\\save_fare_draft')&&!function_exists(__NAMESPACE__.'\\approve_fare_draft'),'Legacy mutation functions removed');
check(query_count('admin_fare_changes')===0,'Legacy fare table retained but no longer written by new flow');
fwrite(STDOUT,"PASS: canonical fare registry, MySQL audit metadata, historical preservation and direct editor rendering\n");
ob_start();
render_header('Dashboard', $identity, 'dashboard');
render_dashboard($identity);
render_footer($identity);
$html = ob_get_clean();
check(str_contains($html, 'Dashboard') && str_contains($html, 'Messages today') && str_contains($html, 'All enquiries'), 'Dashboard renders monitoring metrics');
check(!str_contains($html, 'New messages'), 'Dashboard no longer tracks processing status');
check(!str_contains($html,'Israel local date')&&!str_contains($html,'Received (Israel)'), 'Dashboard timestamp captions omit Israel');
check(!str_contains($html,'set_turnstile'),'Turnstile control appears only on Messages');
check(query_count('admin_enquiries') === 0, 'Dashboard archive is empty after deleting the test message');
check(!str_contains($html, 'Test-Only-Secure-Passphrase'), 'Passwords never render');

$github = github_recent_runs();
check($github['connected'] === false, 'Unconfigured external workflows are not reported as healthy');
fwrite(STDOUT, "PASS: MySQL tables, owner sign-in, staff permissions, contact inbox idempotency and dashboard rendering\n");

// Audit history, including migration fixture and old rows, is retained.
$long='/'.str_repeat('a',220).'/';
audit((int)$owner['id'],'publish_requested','seo',$long,['commit'=>str_repeat('a',40),'token'=>'never-display-this-secret']);
$f=audit_filters(['from'=>'','to'=>'','q'=>substr($long,0,100),'size'=>25]);
check(audit_total($identity,$f)===1,'Long audit item stored and searchable');
$rows=audit_rows($identity,$f,25);
check(count($rows)===1&&audit_item($rows[0])===$long&&!isset(audit_safe_details($rows[0])['token']),'Audit detail allowlist excludes secrets');
check(audit_total($identity,audit_filters(['from'=>'','to'=>'','q'=>'never-display-this-secret']))===0,'Secret details excluded from search');
$restricted=array_replace($identity,['role'=>'admin']);
check(audit_total($restricted,audit_filters(['from'=>'','to'=>'','module'=>'users']))===0,'Admin cannot read owner-only audit modules');
check(audit_total($identity,audit_filters(['from'=>'','to'=>'','module'=>'users']))>0,'Owner can see account history');
$accountFilters=audit_filters(['from'=>'','to'=>'','module'=>'users','q'=>'SECONDOWNER']);
$originalCollation=(string)db()->query('SELECT @@collation_connection')->fetchColumn();
try {
    foreach (['utf8mb4_general_ci','utf8mb4_unicode_ci','utf8mb4_bin'] as $collation) {
        db()->exec('SET collation_connection='.$collation);
        $matched=audit_rows($identity,$accountFilters,100);
        check(count($matched)>0&&count(array_filter($matched,static fn($row)=>$row['target_username']==='secondowner'))>0,'Audit target account join and case-insensitive search independent of '.$collation);
        check(audit_total($identity,audit_filters(['from'=>'','to'=>'','q'=>substr($long,0,100)]))===1,'Audit item and JSON search collation independent of '.$collation);
    }
} finally {
    db()->exec('SET collation_connection='.$originalCollation);
}

for($i=0;$i<52;$i++) audit((int)$owner['id'],'upsert','seo','/pagination-fixture/');
$f=audit_filters(['from'=>'','to'=>'','q'=>'/pagination-fixture/','size'=>25]);
check(audit_total($identity,$f)===52&&count(audit_rows($identity,$f,25))===25&&count(audit_rows($identity,$f,25,50))===2,'Audit pagination and filtered totals');
$csv=fopen('php://temp','w+b');$count=write_audit_csv($csv,audit_export_rows($identity,$f,PHP_INT_MAX));rewind($csv);$csvText=stream_get_contents($csv);fclose($csv);
check($count===52&&str_starts_with($csvText,"\xEF\xBB\xBF"),'Audit CSV contains all filtered pages');
$event=(int)$rows[0]['id'];$_GET=['page'=>'audit','event'=>(string)$event,'from'=>'','to'=>''];
ob_start();render_audit($identity);$auditHtml=ob_get_clean();$_GET=[];
check(str_contains($auditHtml,'Activity details')&&str_contains($auditHtml,'Export CSV')&&str_contains($auditHtml,$long)&&!str_contains($auditHtml,'never-display-this-secret'),'Audit detail and filter view without raw JSON');
audit_security(null,'csrf_rejected');audit_security(null,'csrf_rejected');
check((int)query_one("SELECT COUNT(*) AS n FROM admin_audit WHERE action='csrf_rejected'")['n']===1,'Repeated CSRF security event is sampled');
audit_security(null,'login_failed');audit_security(null,'login_failed');
check((int)query_one("SELECT COUNT(*) AS n FROM admin_audit WHERE action='login_failed' AND item_id IS NULL")['n']===1,'Unknown sign-ins sampled without raw input');
fwrite(STDOUT,"PASS: audit history, long items, role scope, filters, pagination, safe details and CSV\n");
require_once dirname(__DIR__).'/private/src/JobMonitor.php';
$job=job_begin('fx-refresh');check($job!==null,'Task start recorded');
$statuses=array_column(job_local_status(time()),null,'key');
check($statuses['fx-refresh']['status']==='running','Running task visible');
job_finish($job,'success',['reason'=>'unchanged','secret'=>'do not retain']);
$statuses=array_column(job_local_status(time()),null,'key');
check($statuses['fx-refresh']['status']==='healthy'&&$statuses['fx-refresh']['last_success']!==null&&$statuses['fx-refresh']['last']['metrics']===['reason'=>'unchanged'],'Finished task and safe details');
$manual=job_begin('analytics-batch','manual');job_finish($manual,'success');
$statuses=array_column(job_local_status(time()),null,'key');
check($statuses['analytics-batch']['status']==='unknown','Manual runs cannot mask missing cron');
$job=job_begin('fx-refresh');job_finish($job,'failure');
$statuses=array_column(job_local_status(time()),null,'key');
check($statuses['fx-refresh']['status']==='failed'&&$statuses['fx-refresh']['last_success']!==null,'Failure does not erase previous success');
ob_start();render_jobs($identity);$jobHtml=ob_get_clean();
check(str_contains($jobHtml,'Scheduled tasks')&&str_contains($jobHtml,'Bank of Israel exchange rates')&&str_contains($jobHtml,'Last success')&&!str_contains($jobHtml,'do not retain'),'Job overview renders safe observed health');
fwrite(STDOUT,"PASS: observed scheduled jobs, previous success, manual isolation and task overview\n");
require_once dirname(__DIR__).'/private/src/TechnicalLog.php';
$log=technical_log_rows($identity,time());
check(count(array_filter($log['rows'],static fn($r)=>$r['code']==='fx-refresh_failure'))>=1,'Existing job failure appears in technical log');
db()->prepare("INSERT INTO admin_job_events (job_name,status,details) VALUES ('legacy','failure',?)")->execute(['never-display-raw-event-secret']);
ob_start();render_jobs($identity);$logHtml=ob_get_clean();
check(str_contains($logHtml,'Technical logs')&&str_contains($logHtml,'Task execution history')&&!str_contains($logHtml,'never-display-raw-event-secret'),'Technical logs and task history render without legacy raw details');
fwrite(STDOUT,"PASS: task incidents and technical log interface without raw event details\n");
require_once dirname(__DIR__).'/private/src/LogHistory.php';
$history=log_history_report($identity,'tasks',log_history_filters(['th_component'=>'Bank of Israel exchange rates','th_status'=>'failure'],'th_',time()),time());
check(count($history['rows'])>=1&&count(array_filter($history['rows'],static fn($r)=>$r['status']!=='failure'))===0,'Filtered task history');
$old=time()-100*86400;$recentFault=time()-100*86400;$olderFault=time()-370*86400;
$insert=db()->prepare("INSERT INTO admin_job_events (job_name,status,details,observed_at) VALUES ('fx-refresh',?,?,?)");
$ids=[];
foreach([[$old,'success'],[$recentFault,'failure'],[$olderFault,'failure']] as [$when,$outcome]) {
    $insert->execute([$outcome,json_encode(['v'=>1,'mode'=>'scheduled','outcome'=>$outcome,'finished_at'=>$when+1,'duration_seconds'=>1,'metrics'=>[]]),gmdate('Y-m-d H:i:s',$when)]);
    $ids[]=(int)db()->lastInsertId();
}
check(log_prune_tasks(db(),time())>=2,'Expired routine and old fault records pruned');
$q=db()->prepare('SELECT id FROM admin_job_events WHERE id IN (?,?,?)');$q->execute($ids);
check(array_map('intval',$q->fetchAll(\PDO::FETCH_COLUMN))===[$ids[1]],'Recent significant incident retained');
fwrite(STDOUT,"PASS: history filters and structured task retention in MySQL\n");
require_once dirname(__DIR__).'/private/src/NotificationViews.php';
ob_start();render_notification_settings($identity);$ownerNotificationHtml=ob_get_clean();
check(str_contains($ownerNotificationHtml,'Notification settings')&&str_contains($ownerNotificationHtml,'Send test email')&&str_contains($ownerNotificationHtml,'Disabled'),'Owner sees disabled notification settings and test control');
ob_start();render_notification_settings(array_replace($identity,['role'=>'viewer']));$viewerNotificationHtml=ob_get_clean();
check($viewerNotificationHtml==='','Viewer cannot access notification settings');
try { notification_require_owner(array_replace($identity,['role'=>'admin']));check(false,'Nonowner notification action rejected'); } catch (\RuntimeException $e) {}
http_response_code(200);
fwrite(STDOUT,"PASS: owner-only notification settings interface and access checks\n");
require_once dirname(__DIR__).'/private/src/OverviewData.php';
$overviewNow=new \DateTimeImmutable('now',new \DateTimeZone('UTC'));
$overview=overview_collect($identity,[],$overviewNow);
check($overview['sections']['inbox']['state']==='available'&&$overview['sections']['inbox']['data']['counts']['total']===query_count('admin_enquiries'),'Overview reads real stored message totals');
check(count($overview['sections']['inbox']['data']['recent'])<=5,'Overview limits recent messages');
check($overview['sections']['users']['state']==='available'&&$overview['sections']['users']['data']['active']===(int)query_one('SELECT COUNT(*) AS n FROM admin_users WHERE active=1 AND deleted_at IS NULL')['n'],'Overview reads current active account count');
check($overview['sections']['audit']['state']==='available','Overview reuses audit scope');
check($overview['sections']['jobs']['data']['tasks']['state']==='available','Overview reads scheduled task evidence');
$viewerOverview=overview_collect(array_replace($identity,['role'=>'viewer']),[],$overviewNow);
check(!isset($viewerOverview['sections']['analytics'],$viewerOverview['sections']['affiliate'],$viewerOverview['sections']['users']),'Overview hides restricted sources');
check(!array_intersect(['analytics','affiliate','users','seo','content','pricing','audit','redirects'],array_keys($viewerOverview['sections'])),'Viewer receives only authorized modules');
check(!isset($viewerOverview['sections']['jobs']['data']['providers']),'Provider reporting remains owner-only');
$consentRange=overview_range(['period'=>'90'],$overviewNow);
$fastConsent=overview_consent_totals(db(),$consentRange);
$fullConsent=consent_dashboard_load(db(),$consentRange)['totals'];
check($fastConsent===array_intersect_key($fullConsent,$fastConsent),'Overview aggregate matches Consent screen for identical UTC bounds');
ob_start();render_dashboard(array_replace($identity,['role'=>'viewer']));$overviewViewerHtml=ob_get_clean();
foreach(['overview-affiliate','overview-seo','overview-content','overview-administration','TP paid profit','Published fares:'] as $restrictedLabel)
    check(!str_contains($overviewViewerHtml,$restrictedLabel),'Viewer Overview does not expose '.$restrictedLabel);
fwrite(STDOUT,"PASS: Overview real MySQL data and restricted sources\n");
require __DIR__ . '/analytics-integration.php';
