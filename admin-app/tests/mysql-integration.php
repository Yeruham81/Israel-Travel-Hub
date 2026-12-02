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

// Restrict price changes to approved route keys and preserve source baseline.
$catalog = airport_starting_fare_registry();
check(count($catalog) === 11 && $catalog['jerusalem']['amount'] === 550, 'Exact approved route fare registry');
check(fare_amount('650') === 650, 'Whole-NIS value accepted');
$invalidKey = false;
try { fare_record('arbitrary-new-route'); } catch (\RuntimeException $e) { $invalidKey = true; }
check($invalidKey, 'Unregistered route rejects updates');
$invalidPrice = false;
try { fare_amount('-50'); } catch (\RuntimeException $e) { $invalidPrice = true; }
check($invalidPrice, 'Negative price rejected');
save_fare_draft((int)$owner['id'], 'jerusalem', 600, 0);
$pending = query_one('SELECT * FROM admin_fare_changes WHERE route_id = ?', ['jerusalem']);
check($pending !== null && $pending['state'] === 'draft' && (int)$pending['proposed_amount'] === 600, 'Draft stored without publishing');
$staleVersion = false;
try { save_fare_draft((int)$owner['id'], 'jerusalem', 620, 0); } catch (\RuntimeException $e) { $staleVersion = true; }
check($staleVersion, 'Concurrent overwrites prevented');
approve_fare_draft((int)$owner['id'], 'jerusalem', (int)$pending['version']);
$approved = query_one('SELECT * FROM admin_fare_changes WHERE route_id = ?', ['jerusalem']);
check($approved['state'] === 'approved' && (int)$approved['baseline_amount'] === 550, 'Approval preserves published baseline');
ob_start(); render_pricing($identity); $priceHtml = ob_get_clean();
check(str_contains($priceHtml, 'Jerusalem') && str_contains($priceHtml, '₪600'), 'Reviewed proposal displayed without live claim');
ob_start();
render_header('Dashboard', $identity, 'dashboard');
render_dashboard($identity);
render_footer($identity);
$html = ob_get_clean();
check(str_contains($html, 'Dashboard') && str_contains($html, 'Messages today') && str_contains($html, 'All enquiries'), 'Dashboard renders monitoring metrics');
check(!str_contains($html, 'New messages'), 'Dashboard no longer tracks processing status');
check(!str_contains($html,'set_turnstile'),'Turnstile control appears only on Messages');
check(query_count('admin_enquiries') === 0, 'Dashboard archive is empty after deleting the test message');
check(!str_contains($html, 'Test-Only-Secure-Passphrase'), 'Passwords never render');

$github = github_recent_runs();
check($github['connected'] === false, 'Unconfigured external workflows are not reported as healthy');
fwrite(STDOUT, "PASS: MySQL tables, owner sign-in, staff permissions, contact inbox idempotency and dashboard rendering\n");

require __DIR__ . '/analytics-integration.php';
