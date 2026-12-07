<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/SecurityIntegrity.php';
function integrity_test(bool $ok,string $label):void {if(!$ok)throw new \RuntimeException($label);}
$root=sys_get_temp_dir().'/ith-integrity-'.bin2hex(random_bytes(8));mkdir($root,0700);mkdir($root.'/private-admin',0700);mkdir($root.'/public_html',0755);
try{
    $file=$root.'/public_html/index.html';file_put_contents($file,'approved');
    $p=$root.'/private-admin/security-static.json';
    $m=['version'=>1,'scope'=>'static','revision'=>str_repeat('a',40),'files'=>['public_html/index.html'=>hash_file('sha256',$file)]];
    file_put_contents($p,json_encode($m));chmod($p,0600);
    $r=security_manifest_scan($root);
    integrity_test($r['integrity_static']['status']==='pass'&&$r['integrity_legacy']['status']==='unknown','No inferred legacy trust');
    integrity_test((new \ReflectionFunction(__NAMESPACE__.'\\security_manifest_scan'))->getParameters()[2]->getDefaultValue()===SECURITY_INVENTORY_LIMIT,'Shared inventory cap');
    file_put_contents($root.'/public_html/extra.txt','unmanaged');
    $bounded=security_manifest_scan($root,90.0,1);
    integrity_test($bounded['integrity_unmanaged_public_files']['status']==='unknown'&&$bounded['integrity_unexpected_executables']['status']==='unknown','Incomplete traversal never passes');
    file_put_contents($file,'modified');file_put_contents($root.'/public_html/extra.php','fixture');
    $r=security_manifest_scan($root);
    integrity_test($r['integrity_static']['status']==='fail'&&$r['integrity_unexpected_executables']['status']==='fail','Changed and unexpected executable detected');
    unlink($file);integrity_test(security_manifest_scan($root)['integrity_static']['status']==='fail','Missing approved file');
    file_put_contents($root.'/private-admin/security-static.pending','pending');
    integrity_test(security_manifest_scan($root)['integrity_static']['status']==='unknown','Pending deployment not accepted');
    unlink($root.'/private-admin/security-static.pending');
    $m['files']['public_html/../private-admin/config.php']=str_repeat('a',64);file_put_contents($p,json_encode($m));
    integrity_test(security_manifest_read($root.'/private-admin','static')===null,'Traversal rejected');
}finally{
    foreach(glob($root.'/public_html/*')?:[] as $f)unlink($f);
    foreach(glob($root.'/private-admin/*')?:[] as $f)unlink($f);
    rmdir($root.'/public_html');rmdir($root.'/private-admin');rmdir($root);
}
echo "PASS: integrity manifest, changed/missing files, unexpected PHP and pending deployment\n";
