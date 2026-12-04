<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/ConsentLedger.php';

function consent_test(bool $condition,string $label): void {
    if (!$condition) throw new \RuntimeException($label);
    echo "PASS: $label\n";
}
function consent_fixture(): array {
    return [
        'eventId'=>'12345678-1234-4234-8234-123456789012',
        'policyVersion'=>CONSENT_POLICY_VERSION,
        'categories'=>['analytics'=>true,'external'=>false,'marketing'=>false,'advertising'=>false],
        'action'=>'custom','eventType'=>'initial','revokedMask'=>0,'sourcePath'=>'/airport-transfers/',
    ];
}
function consent_rejects(array $data): bool {
    try { consent_parse(json_encode($data,JSON_THROW_ON_ERROR)); return false; }
    catch (\InvalidArgumentException $e) { return true; }
}
$fixture=consent_fixture();
$event=consent_parse(json_encode($fixture,JSON_THROW_ON_ERROR));
consent_test($event['analytics']===1&&$event['advertising']===0&&$event['event_type']==='initial','Strict boolean categories and event metadata');
consent_test(!consent_recording_enabled([])&&!consent_recording_enabled(['consent_ledger_enabled'=>'true'])&&consent_recording_enabled(['consent_ledger_enabled'=>true]),'Explicit boolean opt-in required');
$server=['HTTP_HOST'=>'www.israel-taxi.com','HTTP_ORIGIN'=>'https://www.israel-taxi.com','HTTP_SEC_FETCH_SITE'=>'same-origin'];
consent_test(consent_origin_allowed($server,[]),'Canonical HTTPS same-origin allowed');
foreach (['HTTP_ORIGIN'=>'https://evil.example','HTTP_HOST'=>'evil.example','HTTP_SEC_FETCH_SITE'=>'cross-site'] as $key=>$value) {
    consent_test(!consent_origin_allowed(array_replace($server,[$key=>$value]),[]),'Reject invalid '.$key);
}
consent_test(!consent_origin_allowed(array_diff_key($server,['HTTP_ORIGIN'=>true]),[]),'Origin is required');
foreach ([
    ['policyVersion'=>'unknown'],['eventId'=>'bad'],['action'=>'accept_all'],['action'=>'essential_only'],
    ['revokedMask'=>2],['eventType'=>'withdrawal'],['eventType'=>'withdrawal','revokedMask'=>1],
    ['revokedMask'=>'0'],['sourcePath'=>'/test?email=abc'],['sourcePath'=>'/test%40example.com'],
    ['sourcePath'=>'//external/'],['sourcePath'=>"/foo\n"],['visitorId'=>'private'],
    ['categories'=>array_replace($fixture['categories'],['analytics'=>1])],
    ['categories'=>array_replace($fixture['categories'],['extra'=>false])],
] as $patch) consent_test(consent_rejects(array_replace($fixture,$patch)),'Reject malformed or inconsistent '.implode(',',array_keys($patch)));
$withdrawal=array_replace($fixture,['eventType'=>'withdrawal','revokedMask'=>6]);
consent_test(consent_parse(json_encode($withdrawal))['revoked_mask']===6,'Valid partial withdrawal');
$essential=array_replace($fixture,['action'=>'essential_only','categories'=>array_fill_keys(CONSENT_CATEGORIES,false)]);
consent_test(consent_parse(json_encode($essential))['analytics']===0,'Essential-only refusal accepted');
$all=array_replace($fixture,['action'=>'accept_all','categories'=>array_fill_keys(CONSENT_CATEGORIES,true)]);
consent_test(consent_parse(json_encode($all))['advertising']===1,'Full preference recorded without enabling ads');
$sitemap=tempnam(sys_get_temp_dir(),'ith-consent-');
try {
    file_put_contents($sitemap,'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.israel-taxi.com/airport-transfers/</loc></url></urlset>');
    consent_test(consent_public_path('/airport-transfers',$sitemap,'https://www.israel-taxi.com')==='/airport-transfers/','Known route canonicalized');
    consent_test(consent_public_path('/private-customer-name/',$sitemap,'https://www.israel-taxi.com')===null,'Unknown paths not stored');
    file_put_contents($sitemap,'<!DOCTYPE x [<!ENTITY x SYSTEM "file:///etc/passwd">]><urlset>&x;</urlset>');
    consent_test(consent_public_path('/',$sitemap,'https://www.israel-taxi.com')===null,'DTD rejected');
} finally { unlink($sitemap); }
$secret=str_repeat('a',64);
$hash=consent_source_hash('192.0.2.1',$secret);
consent_test(strlen($hash)===64&&$hash!==hash_hmac('sha256','192.0.2.1',$secret)&&$hash!==consent_source_hash('192.0.2.2',$secret),'Scoped non-plaintext abuse key');
