<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/SecurityEnvironment.php';
if(PHP_SAPI!=='cli')exit(1);
// Fixed canonical HTTPS URL, one anonymous GET. Never log raw headers or cookies.
$r=security_http_probe('admin');
$checks=security_http_checks(static fn(string $target)=>$target==='admin'?$r:null);
$ok=true;
foreach(['http_admin_https','http_admin_response','http_admin_headers','http_admin_session_cookie','http_admin_noindex'] as $key){
    $status=$checks[$key]['status']??'unknown';
    echo $key.': '.$status.PHP_EOL;
    if($status!=='pass')$ok=false;
}
// Also require every configured CSP directive in an enforcing response policy.
// Additional CDN headers are acceptable only if the strict policy is delivered.
foreach(explode(';',ADMIN_CONTENT_SECURITY_POLICY) as $directive){
    $words=preg_split('/\s+/',trim($directive))?:[];
    $name=array_shift($words);
    if(!is_array($r)||!security_csp_has($r,$name,[$words])){
        echo 'Missing expected admin CSP directive: '.$name.PHP_EOL;$ok=false;
    }
}
exit($ok?0:1);
