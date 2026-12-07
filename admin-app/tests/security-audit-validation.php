<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/SecurityAudit.php';
function sec_check(bool $ok,string $label):void {if(!$ok)throw new \RuntimeException($label);}
$root=sys_get_temp_dir().'/ith-security-'.bin2hex(random_bytes(8));
mkdir($root,0700);mkdir($root.'/public_html',0755);
try {
    $web=$root.'/public_html';
    foreach(['admin','api','api/quote-request','api/exchange-rates'] as $d) mkdir($web.'/'.$d,0755);
    foreach(['index.html','.htaccess','admin/index.php','api/quote-request/index.php','api/exchange-rates/index.php'] as $f) file_put_contents($web.'/'.$f,'fixture');
    sec_check(SECURITY_INVENTORY_LIMIT===150000,'Production inventory capacity');
    sec_check((new \ReflectionFunction(__NAMESPACE__.'\\security_audit_public'))->getParameters()[1]->getDefaultValue()===SECURITY_INVENTORY_LIMIT,'Shared default traversal cap');
    $r=security_audit_public($web);
    sec_check($r['public_scan']['status']==='pass'&&$r['public_php_inventory']['count']===3,'Complete public fixture');
    sec_check($r['public_sensitive_entries']['status']==='pass','No sensitive candidates');
    sec_check($r['public_unexpected_php']['status']==='pass','Known paths do not require a manifest');
    mkdir($web.'/api/_internal');
    foreach (SECURITY_PUBLIC_PHP_PATHS as $rel) file_put_contents($web.'/'.$rel,'known');
    $r=security_audit_public($web);
    sec_check($r['public_unexpected_php']['status']==='pass'&&$r['public_php_inventory']['count']===7,'All seven approved public paths');
    file_put_contents($web.'/.htaccess','legitimate updated redirect');
    file_put_contents($web.'/api/_internal/quote.php','legitimate updated handler');
    sec_check(security_audit_public($web)['public_unexpected_php']['status']==='pass','Content changes are not hashed or blocked');
    foreach (['default.php','api/_internal/quote-old.php','admin/extra.PHP','admin/consent.php.jpg','admin/extra.phtml','admin/extra.phps','admin/extra.php8'] as $rel) file_put_contents($web.'/'.$rel,'fixture');
    $r=security_audit_public($web);
    sec_check($r['public_unexpected_php']===security_audit_check('fail',7),'Unknown handlers and double extensions detected, even inside API/admin');
    foreach (['default.php','api/_internal/quote-old.php','admin/extra.PHP','admin/consent.php.jpg','admin/extra.phtml','admin/extra.phps','admin/extra.php8'] as $rel) unlink($web.'/'.$rel);
    sec_check(security_audit_public($web,1)['public_unexpected_php']['status']==='unknown','Incomplete path inventory not healthy');
    file_put_contents($web.'/.env','DO_NOT_PRINT');chmod($web.'/.env',0666);
    symlink($root,$web.'/outside');
    $r=security_audit_public($web);
    sec_check($r['public_sensitive_entries']['count']===1&&$r['public_world_writable']['count']===1&&$r['public_symlinks']['count']===1,'Find sensitive, writable and symlink entries without following');
    sec_check(!str_contains(json_encode($r),'DO_NOT_PRINT'),'No file contents');
    sec_check(security_audit_public($web,1)['public_scan']['status']==='unknown','Budget exhaustion not healthy');
    sec_check(security_audit_public($web.'/outside')['public_scan']['status']==='unknown','Symlink root rejected');
    mkdir($root.'/private-admin',0700);mkdir($root.'/private-admin-db-backups',0700);
    file_put_contents($root.'/private-admin/config.php','PRIVATE');chmod($root.'/private-admin/config.php',0600);
    file_put_contents($root.'/ith-hostinger-config.php','PRIVATE');chmod($root.'/ith-hostinger-config.php',0644);
    $p=security_audit_private($root);
    sec_check($p['private_admin_config']['status']==='pass'&&$p['private_site_config']['status']==='warning','Private file policy');
    sec_check(security_audit_runtime('8.5.13',['curl'])['php_cli_extensions']['status']==='fail','Missing extensions');
    sec_check(security_audit_database(fn()=>['connected'=>true,'events'=>31])['authentication_events_24h']['status']==='warning','Sampled security event threshold');
    sec_check(security_audit_database(fn()=>['connected'=>true,'events'=>null])['authentication_events_24h']['status']==='unknown','Unavailable observations not healthy');
    sec_check(security_audit_database(fn()=>throw new \RuntimeException('SECRET'))['database_connection']['status']==='fail','Safe database failure');
    sec_check(security_audit_summary(['a'=>security_audit_check('unknown')])['status']==='unknown','Incomplete audit not green');
} finally {
    $it=new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root,\FilesystemIterator::SKIP_DOTS),\RecursiveIteratorIterator::CHILD_FIRST);
    foreach($it as $f) {if($f->isLink()||!$f->isDir()) unlink($f->getPathname());else rmdir($f->getPathname());}
    rmdir($root);
}
echo "PASS: bounded local security audit, permissions, sensitive entries, symlinks and safe result reporting\n";
