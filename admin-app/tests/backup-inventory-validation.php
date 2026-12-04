<?php
declare(strict_types=1);
require __DIR__.'/../private/src/Core.php';
require __DIR__.'/../private/src/BackupViews.php';
use function ITH\Admin\backup_deployment_inventory;
use function ITH\Admin\backup_database_inventory;
use function ITH\Admin\backup_display_size;
use function ITH\Admin\backup_view_filter;
use function ITH\Admin\render_backup_deployments;
use function ITH\Admin\render_backup_database;

function check(bool $condition): void {
    if (!$condition) throw new RuntimeException('Backup inventory assertion failed');
}
function cleanup(string $path): void {
    if (is_link($path)||is_file($path)) { unlink($path); return; }
    foreach (array_diff(scandir($path),['.','..']) as $name) cleanup($path.'/'.$name);
    rmdir($path);
}
umask(0077);
$domain=sys_get_temp_dir().'/backup-view-'.bin2hex(random_bytes(8));
mkdir($domain,0700);
try {
    check(backup_deployment_inventory($domain,'website')['state']==='missing');
    check(backup_database_inventory($domain)['state']==='missing');
    mkdir($domain.'/deployment-backups/123456789-1',0700,true);
    $site=$domain.'/deployment-backups/123456789-1';
    file_put_contents($site.'/.asset-manifest','abc.js');
    touch($site.'/.successful');
    file_put_contents($site.'/index.html','<html>fixture</html>');
    symlink('/etc/passwd',$site.'/unsafe');
    symlink($site,$domain.'/deployment-backups/123456790-1');
    mkdir($domain.'/deployment-backups/123456791-1',0700);
    mkdir($domain.'/private-admin-backups/123456789/web',0700,true);
    mkdir($domain.'/private-admin-backups/123456789/src',0700);
    file_put_contents($domain.'/private-admin-backups/123456789/src/private.php','PRIVATE_FIXTURE_NOT_IN_HTML');
    $website=backup_deployment_inventory($domain,'website');
    check($website['total']===2&&$website['unknown']===1);
    $marked=array_values(array_filter($website['rows'],fn($r)=>$r['success']))[0];
    check($marked['manifest']&&$marked['bytes']===null);
    check(backup_deployment_inventory($domain,'website',1)['truncated']);
    $admin=backup_deployment_inventory($domain,'admin');
    check($admin['total']===1&&$admin['rows'][0]['web']&&$admin['rows'][0]['src']&&!$admin['rows'][0]['success']);
    $root=$domain.'/private-admin-db-backups';
    $now=gmdate('Y-m-d\TH:i:s\Z');
    $id='db-'.gmdate('Ymd\THis\Z').'-abcdefghijkl';
    mkdir($root.'/'.$id,0700,true);
    $gz=gzencode('PRIVATE_FIXTURE_NOT_IN_HTML');
    file_put_contents($root.'/'.$id.'/database.sql.gz',$gz);
    $hash=hash('sha256',$gz);
    file_put_contents($root.'/'.$id.'/manifest.json',json_encode(['format_version'=>1,'type'=>'database','kind'=>'scheduled','created_at'=>$now,
        'file'=>'database.sql.gz','compression'=>'gzip','bytes'=>strlen($gz),'sha256'=>$hash,'base_tables'=>1],JSON_THROW_ON_ERROR));
    $db=backup_database_inventory($domain);
    check($db['total']===1&&$db['rows'][0]['retained']&&!isset($db['rows'][0]['sha256']));
    check(backup_display_size(1024)==='1.00 KiB'&&backup_display_size(null)==='Unavailable');
    check(backup_view_filter('database')==='database'&&backup_view_filter(['invalid'])==='all');
    ob_start();
    render_backup_deployments($website,'website');
    render_backup_deployments($admin,'admin');
    render_backup_database($db);
    $html=ob_get_clean();
    foreach(['Website deployment backups','Admin application backups','Database backups','Success marker present','Not confirmed','Manifest present','Scheduled','Review required','Retained by policy'] as $label) check(str_contains($html,$label));
    foreach([$domain,$hash,'PRIVATE_FIXTURE_NOT_IN_HTML','/etc/passwd','storage_reference','name="action"','download=','Restore now'] as $secret) check(!str_contains($html,$secret));
    ob_start();
    \ITH\Admin\render_backup_summary(['count'=>1,'latest'=>1796360038,'scheduled'=>1796360038,'verified'=>null,'bytes'=>10158,'budget'=>2147483648,'checks'=>[]]);
    $summary=ob_get_clean();
    check(str_contains($summary,'class="stat-grid compact backup-stat-grid"'));
    check(substr_count($summary,'class="stat-value backup-stat-datetime"')===3);
    check(substr_count($summary,'class="backup-stat-time"')===2);
    check(str_contains($summary,'Not recorded'));
    $css=file_get_contents(__DIR__.'/../web/assets/admin.css');
    check(str_contains($css,'.backup-stat-grid .backup-stat-datetime{font-size:1.15rem;'));
    check(\ITH\Admin\role_allows('viewer','backups')&&! \ITH\Admin\role_allows('editor','backups'));
    chmod($root,0755);
    check(backup_database_inventory($domain)['state']==='unavailable');
    chmod($root,0700);
} finally { cleanup($domain); }
echo "PASS: distinct local backup inventories, metadata-only views, safe size scan, evidence labels, role and filter rules\n";
