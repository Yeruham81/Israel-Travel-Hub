<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/Core.php';
require_once __DIR__.'/consent-ledger-validation.php';
$pdo=db();
$legacy=$pdo->query("SELECT consent_action,event_type,revoked_mask FROM admin_consent_events WHERE event_id='00000000-0000-4000-8000-000000000001'")->fetch();
consent_test($legacy&&$legacy['consent_action']===null&&$legacy['event_type']===null&&$legacy['revoked_mask']===null,'Migration preserved legacy event without inventing metadata');

$event=consent_parse(json_encode(consent_fixture(),JSON_THROW_ON_ERROR));
$source=consent_source_hash('192.0.2.10',str_repeat('a',64));
consent_test(consent_store($pdo,$event,$source)===202,'Valid event persisted');
consent_test(consent_store($pdo,$event,$source)===202,'Identical retry acknowledged');
$conflict=$event;$conflict['analytics']=0;
consent_test(consent_store($pdo,$conflict,$source)===409,'Conflicting UUID rejected');
$row=$pdo->query("SELECT COUNT(*) AS n,MAX(analytics) AS analytics FROM admin_consent_events WHERE event_id='12345678-1234-4234-8234-123456789012'")->fetch();
consent_test((int)$row['n']===1&&(int)$row['analytics']===1,'One immutable row after retries');
for ($i=3;$i<30;$i++) consent_test(consent_store($pdo,$event,$source)===202,'Bounded same-source retry');
consent_test(consent_store($pdo,$event,$source)===429,'Rate limit applies after 30 requests');
$other=consent_source_hash('192.0.2.11',str_repeat('a',64));
consent_test(consent_store($pdo,$event,$other)===202,'Independent abuse key');
$pdo->exec("UPDATE admin_consent_events SET recorded_at=NOW()-INTERVAL 366 DAY WHERE event_id='00000000-0000-4000-8000-000000000001'");
$pdo->prepare('UPDATE admin_consent_rate_limits SET recorded_at=NOW()-INTERVAL 2 DAY WHERE source_hash=?')->execute([$other]);
echo "Retention fixtures ready.\n";
