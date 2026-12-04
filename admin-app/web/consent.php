<?php
declare(strict_types=1);
use function ITH\Admin\{config, db, web_security, consent_recording_enabled, consent_origin_allowed, consent_parse, consent_public_path, consent_source_hash, consent_store};
use const ITH\Admin\CONSENT_MAX_BODY;

require dirname(__DIR__,2).'/private-admin/src/Core.php';
require dirname(__DIR__,2).'/private-admin/src/ConsentLedger.php';

web_security();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private, max-age=0');

function consent_response(int $status): never {
    http_response_code($status);
    if ($status===429) header('Retry-After: 300');
    echo $status===202?'{"accepted":true}':'{"accepted":false}';
    exit;
}

if (($_SERVER['REQUEST_METHOD']??'')!=='POST') {
    header('Allow: POST');
    consent_response(405);
}

try {
    $cfg=config();
    if (!consent_origin_allowed($_SERVER,$cfg)) consent_response(403);
    // Disabled by default, before reading the payload or touching the database.
    if (!consent_recording_enabled($cfg)) consent_response(503);
    $type=strtolower(trim(explode(';',(string)($_SERVER['CONTENT_TYPE']??''),2)[0]));
    if ($type!=='application/json') consent_response(415);
    $length=(int)($_SERVER['CONTENT_LENGTH']??0);
    if ($length<0||$length>CONSENT_MAX_BODY) consent_response(413);
    $raw=file_get_contents('php://input',false,null,0,CONSENT_MAX_BODY+1);
    if ($raw===false) consent_response(400);
    if (strlen($raw)>CONSENT_MAX_BODY) consent_response(413);
    try { $event=consent_parse($raw); }
    catch (InvalidArgumentException $e) { consent_response(400); }
    $event['source_path']=consent_public_path($event['source_path'],dirname(__DIR__).'/sitemap.xml',$cfg['consent_origin']??'https://www.israel-taxi.com');
    $source=consent_source_hash((string)($_SERVER['REMOTE_ADDR']??''),(string)($cfg['audit_hmac_secret']??''));
    consent_response(consent_store(db(),$event,$source));
} catch (Throwable $error) {
    \ITH\Admin\technical_event('consent_storage');
    error_log('ITH consent ledger unavailable.');
    consent_response(503);
}
