<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

// The shared private directory is outside public_html. No credentials or state
// are deployed from Git. Missing state is OFF; unreadable/corrupt state is NOT OFF.
function turnstile_state_path(): string {
    return dirname(__DIR__).'/turnstile-state.json';
}
function turnstile_keys(): array {
    $path=dirname(__DIR__).'/turnstile-keys.php';
    if (!is_file($path) || is_link($path)) return [];
    try {
        $keys=require $path;
        if (!is_array($keys)) return [];
        $site=$keys['site_key']??null; $secret=$keys['secret_key']??null;
        $hosts=$keys['hostnames']??null;
        if (!is_string($site) || !preg_match('/^[A-Za-z0-9_-]{10,128}$/D',$site)
            || !is_string($secret) || !preg_match('/^[A-Za-z0-9_-]{10,256}$/D',$secret)
            || !is_array($hosts) || !$hosts) return [];
        foreach ($hosts as $host) {
            if (!is_string($host) || !preg_match('/^[a-z0-9.-]{1,253}$/D',$host)) return [];
        }
        return ['site_key'=>$site,'secret_key'=>$secret,'hostnames'=>array_values($hosts)];
    } catch (\Throwable $e) { return []; }
}
function turnstile_mode(): string {
    $file=turnstile_state_path();
    if (is_link($file)) return 'unavailable';
    if (!file_exists($file)) return 'off';
    $raw=@file_get_contents($file);
    if (!is_string($raw)) return 'unavailable';
    return match(trim($raw)) {'true'=>'on','false'=>'off',default=>'unavailable'};
}
function turnstile_ready(): bool {
    $web=dirname(__DIR__,2).'/public_html';
    $bridge=@file_get_contents($web.'/api/_internal/quote.php');
    // Both the manually installed PHP bridge and the static frontend must exist.
    return extension_loaded('curl') && (bool)turnstile_keys()
        && is_string($bridge) && str_contains($bridge,'ITH_TURNSTILE_BRIDGE_V1')
        && @file_get_contents($web.'/turnstile-integration-v1.txt')==="ITH_TURNSTILE_FRONTEND_V1\n";
}
function turnstile_public_status(): array {
    $mode=turnstile_mode();
    if ($mode==='off') return ['enabled'=>false];
    $keys=turnstile_keys();
    if ($mode!=='on' || !$keys) return ['enabled'=>true];
    return ['enabled'=>true,'siteKey'=>$keys['site_key']];
}
function turnstile_write_mode(array $user, bool $enabled): void {
    if (($user['role']??'')!=='owner') throw new RuntimeException('Only the owner may change spam protection.');
    if ($enabled && !turnstile_ready()) throw new RuntimeException('Install the verified bridge and frontend and configure Turnstile keys first.');
    $file=turnstile_state_path();
    if (is_link($file)) throw new RuntimeException('Spam protection state is unavailable.');
    // Atomic replacement: readers never see a partially written state.
    $tmp=@tempnam(dirname($file),'.turnstile-');
    if ($tmp===false) throw new RuntimeException('Unable to save spam protection.');
    try {
        if (!@chmod($tmp,0600) || @file_put_contents($tmp,$enabled?"true\n":"false\n")===false || !@rename($tmp,$file))
            throw new RuntimeException('Unable to save spam protection.');
    } finally { if (is_file($tmp)) @unlink($tmp); }
    audit((int)$user['id'],'set_turnstile','inbox',null,['enabled'=>$enabled]);
}

// Returns only fixed status codes. Never log or archive tokens or secrets.
// Tests supply a verifier that replaces ONLY the outbound HTTP call.
function turnstile_check(mixed $token, ?callable $verify=null): string {
    $mode=turnstile_mode();
    if ($mode==='off') return 'ok';
    $keys=turnstile_keys();
    if ($mode!=='on' || !$keys) return 'unavailable';
    if (!is_string($token) || $token==='' || strlen($token)>2048) return 'required';
    $verify??=static function(string $secret,string $response): ?array {
        $ch=curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
        if ($ch===false) return null;
        curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>http_build_query(['secret'=>$secret,'response'=>$response]),
            CURLOPT_HTTPHEADER=>['Content-Type: application/x-www-form-urlencoded','Accept: application/json'],
            CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_MAXREDIRS=>0,
            CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>6,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2]);
        $raw=curl_exec($ch);
        if (!is_string($raw) || (int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE)!==200) return null;
        $data=json_decode($raw,true);
        return is_array($data)?$data:null;
    };
    try { $result=$verify($keys['secret_key'],$token); }
    catch (\Throwable $e) { return 'unavailable'; }
    if (!is_array($result)) return 'unavailable';
    if (($result['success']??false)!==true || ($result['action']??null)!=='quote'
        || !in_array($result['hostname']??null,$keys['hostnames'],true)) return 'invalid';
    return 'ok';
}
