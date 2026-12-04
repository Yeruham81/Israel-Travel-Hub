<?php
declare(strict_types=1);
namespace ITH\Admin;

if (PHP_SAPI!=='cli') { http_response_code(404);exit(1); }
require_once dirname(__DIR__).'/src/Core.php';
$check=$argc===2&&$argv[1]==='--check';
if($argc!==1&&!$check){fwrite(STDERR,"Invalid migration mode.\n");exit(1);}
try {
    $pdo=db();
    if ((int)$pdo->query("SELECT GET_LOCK('ith_admin_audit_schema',15)")->fetchColumn()!==1) throw new \RuntimeException('Migration lock unavailable.');
    try {
        $column=query_one("SELECT DATA_TYPE,CHARACTER_MAXIMUM_LENGTH FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='admin_audit' AND COLUMN_NAME='item_id'");
        if (!$column||$column['DATA_TYPE']!=='varchar') throw new \RuntimeException('Unexpected audit schema.');
        $changes=[];
        if ((int)$column['CHARACTER_MAXIMUM_LENGTH']<500) $changes[]='MODIFY COLUMN item_id VARCHAR(500) NULL';
        $index=query_one("SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='admin_audit' AND INDEX_NAME='ix_audit_action'");
        if (!$index) $changes[]='ADD INDEX ix_audit_action (action, occurred_at)';
        if ($check) { echo $changes?"NEEDED\n":"READY\n"; exit(0); }
        if ($changes) $pdo->exec('ALTER TABLE admin_audit '.implode(', ',$changes));
        echo "Audit trail schema ready; existing events preserved.\n";
    } finally { $pdo->query("SELECT RELEASE_LOCK('ith_admin_audit_schema')"); }
} catch (\Throwable $e) {
    fwrite(STDERR,"Audit migration failed. Check database configuration and privileges.\n");exit(1);
}
