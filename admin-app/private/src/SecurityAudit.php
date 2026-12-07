<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/Core.php';

/** Stage 1: bounded local inspection. Never read configuration contents, follow
 * links, modify inspected files, or declare an incomplete scan healthy. */
function security_audit_check(string $status,int $count=0): array {
    return ['status'=>$status,'count'=>$count];
}
function security_audit_sensitive_name(string $name): bool {
    return (bool)preg_match('~^(?:\.env(?:\..*)?|wp-config\.php|wp-load\.php|(?:error_log|php_error)(?:\..*)?|\.git|\.svn|\.hg|\.logs|logs)$|\.(?:sql(?:\.gz)?|pem|key|p12|pfx|log(?:\.\d+)?|bak|old|swp)$~iD',$name);
}
// Reviewed public PHP paths, independent of file contents and deployment hashes.
// Admin entrypoints are in admin-app/web; the API paths are the reviewed live inventory.
const SECURITY_PUBLIC_PHP_PATHS=[
    'admin/index.php','admin/consent.php',
    'api/quote-request/index.php','api/exchange-rates/index.php',
    'api/_internal/shared.php','api/_internal/quote.php','api/_internal/fx.php',
];
// Shared traversal cap covers the retained historical asset inventory with headroom.
const SECURITY_INVENTORY_LIMIT=150000;
function security_audit_public(string $root,int $limit=SECURITY_INVENTORY_LIMIT,float $seconds=25.0): array {
    $keys=['public_scan','public_required_files','public_sensitive_entries','public_world_writable','public_symlinks','public_special_entries','public_php_inventory','public_unexpected_php'];
    $out=array_fill_keys($keys,security_audit_check('unknown'));
    if(is_link($root)||!is_dir($root)||realpath($root)!==$root) return $out;
    $missing=0;
    foreach(['index.html','.htaccess','admin/index.php','api/quote-request/index.php','api/exchange-rates/index.php'] as $f)
        if(!is_file($root.'/'.$f)||is_link($root.'/'.$f)) $missing++;
    $out['public_required_files']=security_audit_check($missing?'fail':'pass',$missing);
    $n=0;$sensitive=0;$writable=0;$links=0;$special=0;$php=0;$unexpected=0;$complete=true;
    $deadline=microtime(true)+$seconds;
    try {
        $stack=[$root];
        while($stack) {
            $dir=array_pop($stack);
            if(is_link($dir)||!is_dir($dir)) {$complete=false;continue;}
            foreach(new \FilesystemIterator($dir,\FilesystemIterator::SKIP_DOTS) as $entry) {
                if($n>=$limit||microtime(true)>=$deadline) {$complete=false;break 2;}
                $n++;$path=$entry->getPathname();$name=$entry->getFilename();
                $stat=@lstat($path);
                if($stat===false) {$complete=false;continue;}
                $kind=$stat['mode']&0170000;
                if(security_audit_sensitive_name($name)) $sensitive++;
                if($kind===0120000) {$links++;continue;}
                if(($stat['mode']&0002)!==0) $writable++;
                if($kind===0040000) {$stack[]=$path;continue;}
                if($kind!==0100000) {$special++;continue;}
                if(preg_match('/\.(?:php[0-9]*|phtml|phar|pht|phps|inc)(?:\.|$)/i',$name)) {
                    $php++;
                    $relative=substr($path,strlen($root)+1);
                    if(!in_array($relative,SECURITY_PUBLIC_PHP_PATHS,true)) $unexpected++;
                }
            }
        }
    } catch(\Throwable $e) {$complete=false;}
    $out['public_scan']=security_audit_check($complete?'pass':'unknown',$n);
    foreach(['public_sensitive_entries'=>$sensitive,'public_world_writable'=>$writable,'public_symlinks'=>$links,'public_special_entries'=>$special] as $key=>$count)
        $out[$key]=security_audit_check($count?($key==='public_symlinks'?'warning':'fail'):($complete?'pass':'unknown'),$count);
    $out['public_php_inventory']=security_audit_check($complete?'info':'unknown',$php);
    // Report observed unexpected paths even if a later part of the scan times out.
    $out['public_unexpected_php']=security_audit_check($unexpected?'fail':($complete?'pass':'unknown'),$unexpected);
    return $out;
}
function security_audit_private(string $domain): array {
    $out=[];
    foreach(['private_admin'=>'private-admin','private_database_backups'=>'private-admin-db-backups',
        'private_admin_config'=>'private-admin/config.php','private_site_config'=>'ith-hostinger-config.php'] as $key=>$relative) {
        $path=$domain.'/'.$relative;$st=@lstat($path);
        $directory=in_array($key,['private_admin','private_database_backups'],true);
        if($st===false) {$out[$key]=security_audit_check($key==='private_database_backups'?'unknown':'fail');continue;}
        $kind=$st['mode']&0170000;
        $safe=$kind===($directory?0040000:0100000)&&realpath($path)===$path;
        $out[$key]=security_audit_check(!$safe?'fail':(($st['mode']&0077)!==0?'warning':'pass'));
    }
    return $out;
}
function security_audit_runtime(string $version,array $extensions): array {
    $missing=count(array_diff(['curl','filter','hash','json','mbstring','openssl','pdo_mysql','dom'],$extensions));
    return ['php_cli_version'=>security_audit_check(version_compare($version,'8.5.0','>=')&&version_compare($version,'9.0.0','<')?'pass':'warning'),
        'php_cli_extensions'=>security_audit_check($missing?'fail':'pass',$missing)];
}
function security_audit_database(?callable $probe=null): array {
    $out=['database_connection'=>security_audit_check('unknown'),'authentication_events_24h'=>security_audit_check('unknown')];
    $probe??=static function():array {
        $pdo=db_new_connection();
        if((string)$pdo->query('SELECT 1')->fetchColumn()!=='1') throw new \RuntimeException('Unavailable');
        try {
            $n=$pdo->query("SELECT COUNT(*) FROM admin_audit WHERE action IN ('login_failed','login_blocked') AND occurred_at >= UTC_TIMESTAMP()-INTERVAL 1 DAY")->fetchColumn();
            return ['connected'=>true,'events'=>(int)$n];
        } catch(\Throwable $e) {return ['connected'=>true,'events'=>null];}
    };
    try {
        $r=$probe();if(($r['connected']??false)!==true) throw new \RuntimeException('Unavailable');
        $out['database_connection']=security_audit_check('pass');
        $n=$r['events']??null;
        if(is_int($n)&&$n>=0) $out['authentication_events_24h']=security_audit_check($n>=30?'warning':'info',$n);
    } catch(\Throwable $e) {$out['database_connection']=security_audit_check('fail');}
    return $out;
}
function security_audit_summary(array $checks): array {
    $counts=array_fill_keys(['pass','info','warning','fail','unknown'],0);
    foreach($checks as $row) $counts[$row['status']]++;
    return ['status'=>$counts['fail']?'fail':($counts['unknown']?'unknown':($counts['warning']?'warning':'pass')),'counts'=>$counts];
}
function security_audit_local(string $domain): array {
    if(is_link($domain)||realpath($domain)!==$domain) throw new \RuntimeException('Unsafe domain root');
    require_once __DIR__.'/SecurityEnvironment.php';
    $checks=security_audit_public($domain.'/public_html')+security_audit_private($domain)
        +security_audit_runtime(PHP_VERSION,get_loaded_extensions())+security_audit_database()
        +security_http_checks()+security_cli_policy()+security_db_policy();
    return ['version'=>1,'checked_at'=>gmdate('c'),'scope'=>'production_monitoring','checks'=>$checks]+security_audit_summary($checks);
}
