<?php
declare(strict_types=1);
namespace ITH\Admin;

use PDO;
use RuntimeException;
use InvalidArgumentException;

const CONSENT_POLICY_VERSION = '2026-12-v1';
const CONSENT_CATEGORIES = ['analytics','external','marketing','advertising'];
const CONSENT_MAX_BODY = 2048;

/** Never enable implicitly; the privacy notice and retention schedule must be ready first. */
function consent_recording_enabled(array $cfg): bool {
    return ($cfg['consent_ledger_enabled']??false)===true;
}

/** Browser Origin is a cross-origin protection, not proof of identity. */
function consent_origin_allowed(array $server, array $cfg): bool {
    $expected=$cfg['consent_origin']??'https://www.israel-taxi.com';
    if (!is_string($expected)||!preg_match('~^https://[a-z0-9.-]+(?::[0-9]{1,5})?$~D',$expected)) return false;
    return ($server['HTTP_ORIGIN']??'')===$expected
        && strtolower((string)($server['HTTP_HOST']??''))===substr($expected,8)
        && (!isset($server['HTTP_SEC_FETCH_SITE'])||$server['HTTP_SEC_FETCH_SITE']==='same-origin');
}

/** Accept only a first-party path, never a query, fragment, arbitrary URL or encoded identifier. */
function consent_path_valid(string $path): bool {
    return strlen($path)<=500 && preg_match('~^/(?:[a-z0-9-]+/)*[a-z0-9-]*$~D',$path)===1;
}

/** Keep source only if it occurs in the locally deployed public sitemap. Unknown paths are omitted. */
function consent_public_path(?string $path, string $sitemap, string $origin): ?string {
    if ($path===null||!consent_path_valid($path)||!is_file($sitemap)||is_link($sitemap)) return null;
    $raw=@file_get_contents($sitemap,false,null,0,1000001);
    if (!is_string($raw)||strlen($raw)>1000000||stripos($raw,'<!DOCTYPE')!==false) return null;
    $xml=new \DOMDocument();
    if (!@$xml->loadXML($raw,LIBXML_NONET)) return null;
    $xpath=new \DOMXPath($xml);
    $xpath->registerNamespace('s','http://www.sitemaps.org/schemas/sitemap/0.9');
    foreach ($xpath->query('/s:urlset/s:url/s:loc') as $loc) {
        if ($loc->textContent===$origin.$path) return $path;
        if ($path!=='/'&&!str_ends_with($path,'/')&&$loc->textContent===$origin.$path.'/') return $path.'/';
    }
    return null;
}

function consent_mask(array $categories): int {
    $mask=0;
    foreach (CONSENT_CATEGORIES as $i=>$key) if (($categories[$key]??false)===true) $mask|=1<<$i;
    return $mask;
}

/** A strict versioned, minimal contract. Action is the explicit button; category mask is the outcome. */
function consent_parse(string $raw): array {
    if ($raw===''||strlen($raw)>CONSENT_MAX_BODY) throw new InvalidArgumentException('Invalid consent payload');
    $data=json_decode($raw,true,8);
    $keys=['eventId','policyVersion','categories','action','eventType','revokedMask','sourcePath'];
    if (!is_array($data)||array_is_list($data)||array_diff(array_keys($data),$keys)||array_diff(array_slice($keys,0,6),array_keys($data))) throw new InvalidArgumentException('Invalid consent fields');
    $id=$data['eventId'];
    $categories=$data['categories'];
    $action=$data['action'];
    $type=$data['eventType'];
    $revoked=$data['revokedMask'];
    $path=$data['sourcePath']??null;
    if (!is_string($id)||!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iD',$id)
        ||$data['policyVersion']!==CONSENT_POLICY_VERSION
        ||!is_array($categories)||count($categories)!==4
        ||!in_array($action,['accept_all','essential_only','custom'],true)
        ||!in_array($type,['initial','renewal','change','withdrawal'],true)
        ||!is_int($revoked)||$revoked<0||$revoked>15
        ||($path!==null&&(!is_string($path)||!consent_path_valid($path)))) throw new InvalidArgumentException('Invalid consent values');
    foreach (CONSENT_CATEGORIES as $name) if (!array_key_exists($name,$categories)||!is_bool($categories[$name])) throw new InvalidArgumentException('Invalid consent category');
    $mask=consent_mask($categories);
    if (($action==='accept_all'&&$mask!==15)||($action==='essential_only'&&$mask!==0)
        ||($type==='withdrawal'&&($revoked===0||($revoked&$mask)!==0))
        ||($type!=='withdrawal'&&$revoked!==0)) throw new InvalidArgumentException('Inconsistent consent choice');
    return [
        'event_id'=>strtolower($id),'policy_version'=>CONSENT_POLICY_VERSION,
        'analytics'=>(int)$categories['analytics'],'external_content'=>(int)$categories['external'],
        'marketing'=>(int)$categories['marketing'],'advertising'=>(int)$categories['advertising'],
        'consent_action'=>$action,'event_type'=>$type,'revoked_mask'=>$revoked,'source_path'=>$path,
    ];
}

/** Separate short-lived abuse prevention from the event ledger. Never trust arbitrary forwarded IP headers. */
function consent_source_hash(string $address,string $secret): string {
    if (!preg_match('/^[a-f0-9]{64}$/D',$secret)||!filter_var($address,FILTER_VALIDATE_IP)) throw new RuntimeException('Invalid consent rate configuration');
    return hash_hmac('sha256','consent-rate-v1:'.bin2hex(inet_pton($address)),$secret);
}

/** Serialized per source, bounded rate, immutable idempotency, no visitor linkage in the ledger. */
function consent_store(PDO $pdo,array $event,string $source): int {
    if (!preg_match('/^[a-f0-9]{64}$/D',$source)) throw new RuntimeException('Invalid consent rate key');
    $lockName=hash('sha256','ith-consent-lock:'.$source);
    $lock=$pdo->prepare('SELECT GET_LOCK(?, 2)');
    $lock->execute([$lockName]);
    if ((int)$lock->fetchColumn()!==1) throw new RuntimeException('Consent rate lock unavailable');
    try {
        $pdo->beginTransaction();
        $count=$pdo->prepare('SELECT COUNT(*) FROM admin_consent_rate_limits WHERE source_hash=? AND recorded_at > (NOW() - INTERVAL 5 MINUTE)');
        $count->execute([$source]);
        if ((int)$count->fetchColumn()>=30) { $pdo->rollBack(); return 429; }
        $pdo->prepare('INSERT INTO admin_consent_rate_limits (source_hash) VALUES (?)')->execute([$source]);
        $pdo->prepare('INSERT INTO admin_consent_events (event_id,policy_version,analytics,external_content,marketing,advertising,consent_action,event_type,revoked_mask,source_path)
            VALUES (?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE event_id=event_id')->execute(array_values($event));
        $select=$pdo->prepare('SELECT event_id,policy_version,analytics,external_content,marketing,advertising,consent_action,event_type,revoked_mask,source_path FROM admin_consent_events WHERE event_id=? FOR UPDATE');
        $select->execute([$event['event_id']]);
        $existing=$select->fetch(PDO::FETCH_ASSOC);
        if (!$existing) throw new RuntimeException('Consent write not verified');
        foreach (['analytics','external_content','marketing','advertising','revoked_mask'] as $key) {
            if ($existing[$key]!==null) $existing[$key]=(int)$existing[$key];
        }
        // Source can disappear from the sitemap between retries. It is contextual only.
        // All substantive choice fields must match; the original source is never overwritten.
        unset($existing['source_path'],$event['source_path']);
        $same=$existing===$event;
        $pdo->commit();
        return $same?202:409;
    } catch (\Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    } finally {
        $release=$pdo->prepare('SELECT RELEASE_LOCK(?)');
        $release->execute([$lockName]);
    }
}
