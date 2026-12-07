<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/SecurityAudit.php';
const SECURITY_MANIFEST_SCOPES=['static','admin','legacy'];

function security_manifest_allowed(string $scope,string $path): bool {
    $p=explode('/',$path);
    if(strlen($path)>512||count($p)<2)return false;
    foreach($p as $part)if(!preg_match('/^[A-Za-z0-9_.@+-]+$/D',$part)||in_array($part,['.','..'],true))return false;
    if($scope==='static')return $p[0]==='public_html'&&!in_array($p[1],['admin','api','.well-known','.htaccess','.user.ini','.ith-static-deploy-ok','wp-content','wp-admin','wp-includes'],true)
        &&$path!=='public_html/data/boi-exchange-rates.json'&&!array_filter($p,static fn($v)=>str_ends_with($v,'.php'));
    if($scope==='admin')return ($p[0]==='public_html'&&$p[1]==='admin'&&!str_ends_with($path,'.bak')&&$path!=='public_html/admin/.ith-admin-deploy-ok')
        ||($p[0]==='private-admin'&&((in_array($p[1],['src','bin'],true)&&count($p)>2)||in_array($path,['private-admin/schema.sql','private-admin/config.example.php'],true)));
    return $scope==='legacy'&&$p[0]==='public_html'&&(in_array($path,['public_html/.htaccess','public_html/.user.ini'],true)||($p[1]==='api'&&count($p)>2));
}
function security_manifest_read(string $private,string $scope): ?array {
    if(!in_array($scope,SECURITY_MANIFEST_SCOPES,true))return null;
    $path=$private.'/security-'.$scope.'.json';clearstatcache(true,$path);
    if(is_link($path)||!is_file($path)||realpath($path)!==$path||((fileperms($path)&0077)!==0))return null;
    $raw=@file_get_contents($path,false,null,0,8388609);
    if(!is_string($raw)||strlen($raw)>8388608)return null;
    try{$m=json_decode($raw,true,8,JSON_THROW_ON_ERROR);}catch(\Throwable $e){return null;}
    if(!is_array($m)||($m['version']??null)!==1||($m['scope']??null)!==$scope||!is_string($m['revision']??null)||!preg_match('/^[a-f0-9]{40}$/D',$m['revision'])||!is_array($m['files']??null)||count($m['files'])<1||count($m['files'])>50000)return null;
    foreach($m['files'] as $rel=>$hash)if(!is_string($rel)||!security_manifest_allowed($scope,$rel)||!is_string($hash)||!preg_match('/^[a-f0-9]{64}$/D',$hash))return null;
    $required=match($scope){'static'=>['public_html/index.html'],'admin'=>['public_html/admin/index.php','public_html/admin/.htaccess','private-admin/schema.sql'],default=>['public_html/.htaccess','public_html/api/quote-request/index.php','public_html/api/exchange-rates/index.php']};
    foreach($required as $rel)if(!isset($m['files'][$rel]))return null;
    return $m;
}
function security_manifest_pending(string $private,string $scope): bool {
    $path=$private.'/security-'.$scope.'.pending';clearstatcache(true,$path);
    return file_exists($path)||is_link($path);
}
function security_manifest_scan(string $domain,float $seconds=90.0,int $limit=SECURITY_INVENTORY_LIMIT): array {
    $private=$domain.'/private-admin';$checks=[];$approved=[];$complete=[];$identities=[];
    $deadline=microtime(true)+$seconds;$bytes=0;
    foreach(SECURITY_MANIFEST_SCOPES as $scope) {
        $key='integrity_'.$scope;$checks[$key]=security_audit_check('unknown');
        if(security_manifest_pending($private,$scope)||($m=security_manifest_read($private,$scope))===null)continue;
        $bad=0;$all=true;
        foreach($m['files'] as $rel=>$hash) {
            $path=$domain.'/'.$rel;clearstatcache(true,$path);
            if(microtime(true)>=$deadline||$bytes>=4294967296){$all=false;break;}
            if(!is_file($path)||is_link($path)||realpath($path)!==$path){$bad++;continue;}
            $size=@filesize($path);
            if($size===false||$size>4294967296-$bytes){$all=false;break;}
            $bytes+=$size;$actual=@hash_file('sha256',$path);
            if(!is_string($actual)){$all=false;continue;}
            if(!hash_equals($hash,$actual))$bad++;
        }
        if(security_manifest_pending($private,$scope)||security_manifest_read($private,$scope)!==$m)continue;
        $approved+=$m['files'];$complete[$scope]=true;$identities[$scope]=$m;
        $checks[$key]=security_audit_check($bad?'fail':($all?'pass':'unknown'),$bad);
    }
    $extra=0;$unmanaged=0;$inventory=true;$n=0;
    try {
        $root=$domain.'/public_html';
        if(realpath($root)!==$root||!is_dir($root))throw new \RuntimeException('Unsafe webroot');
        $it=new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root,\FilesystemIterator::SKIP_DOTS));
        foreach($it as $f) {
            if(++$n>$limit||microtime(true)>=$deadline){$inventory=false;break;}
            $rel='public_html/'.substr($f->getPathname(),strlen($root)+1);
            if(isset($approved[$rel])||$f->isLink()||!$f->isFile())continue;
            $name=$f->getFilename();
            $executable=(bool)preg_match('/\.(?:php[0-9]*|phtml|phar)(?:\.|$)/i',$name)||in_array(strtolower($name),['.htaccess','.user.ini'],true);
            $scope=str_starts_with($rel,'public_html/admin/')?'admin':(security_manifest_allowed('legacy',$rel)?'legacy':'static');
            if($executable&&isset($complete[$scope]))$extra++;
            elseif(!$executable)$unmanaged++;
        }
        // Extra PHP/config handlers in deployed private code are also suspicious.
        if(isset($complete['admin']))foreach(['src','bin'] as $sub) {
            $dir=$private.'/'.$sub;
            if(realpath($dir)!==$dir)throw new \RuntimeException('Unsafe private code directory');
            foreach(new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir,\FilesystemIterator::SKIP_DOTS)) as $f) {
                if(++$n>$limit||microtime(true)>=$deadline){$inventory=false;break 2;}
                $rel='private-admin/'.substr($f->getPathname(),strlen($private)+1);
                if(!isset($approved[$rel])&&($f->isLink()||$f->isFile()))$extra++;
            }
        }
    }catch(\Throwable $e){$inventory=false;}
    foreach($identities as $scope=>$m)if(security_manifest_pending($private,$scope)||security_manifest_read($private,$scope)!==$m){
        $checks['integrity_'.$scope]=security_audit_check('unknown');unset($complete[$scope]);$inventory=false;
    }
    $checks['integrity_unexpected_executables']=security_audit_check(!$inventory?'unknown':($extra?'fail':(count($complete)===3?'pass':'unknown')),$extra);
    $checks['integrity_unmanaged_public_files']=security_audit_check($inventory?'info':'unknown',$unmanaged);
    return $checks;
}
