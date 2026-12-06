<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/SecurityAudit.php';

const SECURITY_ORIGIN='https://www.israel-taxi.com';

/** Fixed endpoints only; no credentials, cookies, redirects, user input or form submissions.
 * Discard response bodies and keep headers/certificate data only in memory. */
function security_http_probe(string $target): ?array {
    $urls=['home'=>SECURITY_ORIGIN.'/','quote'=>SECURITY_ORIGIN.'/api/quote-request/',
        'admin'=>SECURITY_ORIGIN.'/admin/','http'=>'http://www.israel-taxi.com/'];
    if(!isset($urls[$target])||!function_exists('curl_init'))return null;
    $ch=curl_init($urls[$target]);if($ch===false)return null;
    $headers=[];$headerBytes=0;$bodyBytes=0;
    try {
        curl_setopt_array($ch,[CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>12,CURLOPT_FOLLOWLOCATION=>false,
            CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_CERTINFO=>true,
            CURLOPT_USERAGENT=>'IsraelTravelHub-local-security-audit/1.0',CURLOPT_HTTPGET=>true,
            CURLOPT_HEADERFUNCTION=>static function($ch,string $line)use(&$headers,&$headerBytes):int {
                $len=strlen($line);$headerBytes+=$len;if($headerBytes>65536)return 0;
                if(preg_match('~^HTTP/\S+\s+\d{3}~i',$line))$headers=[];
                elseif(($colon=strpos($line,':'))!==false){
                    $name=strtolower(trim(substr($line,0,$colon)));
                    if(preg_match('/^[a-z0-9-]+$/D',$name))$headers[$name][]=trim(substr($line,$colon+1));
                }
                return $len;
            },
            CURLOPT_WRITEFUNCTION=>static function($ch,string $chunk)use(&$bodyBytes):int {
                $n=strlen($chunk);$bodyBytes+=$n;return $bodyBytes<=4194304?$n:0;
            }]);
        $ok=curl_exec($ch);$error=curl_errno($ch);
        if($ok===false)return ['error'=>in_array($error,[51,60,77,83,90,91],true)?'tls':'transport'];
        $certs=curl_getinfo($ch,CURLINFO_CERTINFO);$expiry=null;
        if(is_array($certs)&&is_array($certs[0]??null))foreach($certs[0] as $key=>$value){
            if(strtolower((string)$key)==='expire date'&&is_string($value)){
                $t=strtotime($value);if($t!==false)$expiry=$t;
            }
        }
        return ['status'=>(int)curl_getinfo($ch,CURLINFO_HTTP_CODE),'headers'=>$headers,'expires'=>$expiry];
    }finally{unset($ch);}
}
function security_header_values(array $r,string $name): array {
    $v=$r['headers'][$name]??[];
    return is_array($v)?array_values(array_filter($v,'is_string')):[];
}
function security_header_all(array $r,string $name,callable $accept): bool {
    $values=security_header_values($r,$name);
    if(!$values)return false;
    foreach($values as $v)if(!$accept($v))return false;
    return true;
}
function security_header_tokens(array $r,string $name): array {
    $out=[];
    foreach(security_header_values($r,$name) as $v)foreach(explode(',',$v) as $token)$out[]=strtolower(trim($token));
    return $out;
}
function security_csp_has(array $r,string $directive,array $values): bool {
    foreach(security_header_values($r,'content-security-policy') as $policy)
        foreach(explode(',',$policy) as $part){
            // First occurrence of a directive is authoritative in each policy.
            foreach(explode(';',$part) as $d){
                $words=preg_split('/\s+/',trim($d))?:[];
                if(strtolower($words[0]??'')!==$directive)continue;
                if(in_array(array_slice($words,1),$values,true))return true;
                break;
            }
        }
    return false;
}
function security_http_checks(?callable $probe=null,?int $now=null): array {
    $probe??=__NAMESPACE__.'\\security_http_probe';$now??=time();
    $checks=[];
    foreach(['home','quote','admin'] as $target){
        $keys=['https','headers','response'];
        if($target==='home')$keys=array_merge($keys,['certificate','hsts']);
        if($target==='admin')$keys=array_merge($keys,['session_cookie','noindex']);
        foreach($keys as $key)$checks['http_'.$target.'_'.$key]=security_audit_check('unknown');
        try{$r=$probe($target);}catch(\Throwable $e){continue;}
        if(!is_array($r))continue;
        if(isset($r['error'])){
            if($r['error']==='tls')$checks['http_'.$target.'_https']=security_audit_check('fail');
            continue;
        }
        if(!is_int($r['status']??null)||$r['status']<100||$r['status']>599)continue;
        $checks['http_'.$target.'_https']=security_audit_check('pass');
        $expected=$target==='quote'?[200,405]:[200];
        $ok=in_array($r['status'],$expected,true);
        $checks['http_'.$target.'_response']=security_audit_check($ok?'pass':'fail');
        if(!$ok)continue;
        $base=security_header_all($r,'x-content-type-options',static fn($v)=>strtolower($v)==='nosniff')
            &&security_header_all($r,'referrer-policy',static fn($v)=>trim($v)!=='')
            &&security_header_all($r,'permissions-policy',static fn($v)=>trim($v)!=='');
        $cache=security_header_tokens($r,'cache-control');
        if($target==='home'){
            $base=$base&&security_header_all($r,'x-frame-options',static fn($v)=>in_array(strtoupper($v),['DENY','SAMEORIGIN'],true))
                &&security_csp_has($r,'base-uri',[["'self'"],["'none'"]])
                &&security_csp_has($r,'object-src',[["'none'"]]);
            $expires=$r['expires']??null;
            if(is_int($expires)){
                $days=(int)floor(($expires-$now)/86400);
                $checks['http_home_certificate']=security_audit_check($days<0?'fail':($days<14?'warning':'pass'),max(0,$days));
            }
            $hsts=security_header_all($r,'strict-transport-security',static function($v):bool{
                return preg_match('/(?:^|;)\s*max-age\s*=\s*(\d+)(?:\s*;|$)/i',$v,$m)===1&&(int)$m[1]>0;
            });
            $checks['http_home_hsts']=security_audit_check($hsts?'pass':'warning');
        }elseif($target==='quote'){
            $base=$base&&in_array('no-store',$cache,true);
        }else{
            $base=$base&&in_array('no-store',$cache,true)&&in_array('private',$cache,true)&&!in_array('public',$cache,true)
                &&security_header_all($r,'x-frame-options',static fn($v)=>strtoupper($v)==='DENY')
                &&security_csp_has($r,'default-src',[["'none'"]])&&security_csp_has($r,'base-uri',[["'none'"]])
                &&security_csp_has($r,'frame-ancestors',[["'none'"]])&&security_csp_has($r,'form-action',[["'self'"]]);
            $robots=security_header_tokens($r,'x-robots-tag');
            $checks['http_admin_noindex']=security_audit_check(in_array('noindex',$robots,true)?'pass':'fail');
            $cookies=0;$safe=true;
            foreach(security_header_values($r,'set-cookie') as $cookie){
                $parts=explode(';',$cookie);$first=array_shift($parts);
                if(!str_starts_with($first,'ith_admin_session='))continue;
                $cookies++;$flags=array_map(static fn($v)=>strtolower(trim($v)),$parts);
                if(!in_array('secure',$flags,true)||!in_array('httponly',$flags,true)||!in_array('samesite=strict',$flags,true)
                    ||!in_array('path=/admin/',$flags,true)||array_filter($flags,static fn($v)=>str_starts_with($v,'domain=')))$safe=false;
            }
            $checks['http_admin_session_cookie']=security_audit_check($cookies?($safe?'pass':'fail'):'unknown');
        }
        $checks['http_'.$target.'_headers']=security_audit_check($base?'pass':'fail');
    }
    $checks['http_upgrade']=security_audit_check('unknown');
    try{$r=$probe('http');}catch(\Throwable $e){$r=null;}
    if(is_array($r)&&isset($r['status'])){
        $ok=in_array($r['status'],[301,302,307,308],true)
            &&security_header_all($r,'location',static fn($v)=>$v===SECURITY_ORIGIN.'/');
        $checks['http_upgrade']=security_audit_check($ok?'pass':'fail');
    }
    return $checks;
}
/** Review effective CLI settings only; web SAPI configuration is not inferred. */
function security_cli_policy(?callable $get=null): array {
    $get??='ini_get';
    $v=$get('allow_url_include');
    $disabled=is_string($v)&&in_array(strtolower(trim($v)),['','0','off','false','no'],true);
    return ['php_cli_url_include'=>security_audit_check($v===false?'unknown':($disabled?'pass':'fail'))];
}
/** No raw grants, database names, usernames or SQL text leave this function. */
function security_db_policy(?callable $probe=null): array {
    $out=['database_global_privileges'=>security_audit_check('unknown'),'database_local_infile'=>security_audit_check('unknown')];
    $probe??=static function():array{
        $pdo=db_new_connection();$result=[];
        try{$result['grants']=$pdo->query('SHOW GRANTS')->fetchAll(\PDO::FETCH_COLUMN);}catch(\Throwable $e){}
        try{$result['local_infile']=$pdo->query('SELECT @@GLOBAL.local_infile')->fetchColumn();}catch(\Throwable $e){}
        return $result;
    };
    try{$r=$probe();}catch(\Throwable $e){return $out;}
    $grants=$r['grants']??null;
    if(is_array($grants)&&count($grants)>0&&count($grants)<=100){
        $bad=0;$unknown=false;
        foreach($grants as $g){
            if(!is_string($g)||strlen($g)>8192){$unknown=true;continue;}
            if(preg_match('/\bWITH\s+GRANT\s+OPTION\b/i',$g))$bad++;
            // Global USAGE is a normal account grant; other global rights merit review.
            if(preg_match('/^GRANT\s+(.+?)\s+ON\s+\*\.\*\s+TO\s+/i',$g,$m)){
                if(strtoupper(trim($m[1]))!=='USAGE')$bad++;
            }elseif(!preg_match('/^GRANT\s+.+?\s+ON\s+.+?\s+TO\s+/i',$g)){
                // Roles/proxy or unfamiliar syntax cannot establish effective rights.
                $unknown=true;
            }
        }
        $out['database_global_privileges']=security_audit_check($bad?'warning':($unknown?'unknown':'pass'),$bad);
    }
    $local=$r['local_infile']??null;
    if(in_array($local,[0,1,'0','1','ON','OFF'],true))
        $out['database_local_infile']=security_audit_check(in_array($local,[1,'1','ON'],true)?'warning':'pass');
    return $out;
}
