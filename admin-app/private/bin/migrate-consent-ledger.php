<?php
declare(strict_types=1);
namespace ITH\Admin;

if (PHP_SAPI!=='cli') { http_response_code(404);exit(1); }
require_once dirname(__DIR__).'/src/Core.php';
$check=$argc===2&&$argv[1]==='--check';
if($argc!==1&&!$check){fwrite(STDERR,"Invalid migration mode.\n");exit(1);}

try {
    $pdo=db();
    if ((int)$pdo->query("SELECT GET_LOCK('ith_admin_consent_schema',15)")->fetchColumn()!==1) throw new \RuntimeException('Migration lock unavailable.');
    try {
        $columns=array_column(query_all("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='admin_consent_events'"),'COLUMN_NAME');
        if (!$columns) throw new \RuntimeException('Initialize the admin database first.');
        $definitions=[
            'consent_action'=>"ENUM('accept_all','essential_only','custom') NULL",
            'event_type'=>"ENUM('initial','renewal','change','withdrawal') NULL",
            'revoked_mask'=>'TINYINT UNSIGNED NULL',
        ];
        $add=[];
        foreach ($definitions as $name=>$definition) if (!in_array($name,$columns,true)) $add[]='ADD COLUMN '.$name.' '.$definition;
        $index=query_one("SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='admin_consent_rate_limits' AND INDEX_NAME='ix_consent_rate_retention'");
        if ($check) { echo ($add||!$index)?"NEEDED\n":"READY\n"; exit(0); }
        if ($add) $pdo->exec('ALTER TABLE admin_consent_events '.implode(', ',$add));
        if (!$index) $pdo->exec('ALTER TABLE admin_consent_rate_limits ADD INDEX ix_consent_rate_retention (recorded_at)');
        echo "Consent ledger schema ready; existing events preserved.\n";
    } finally { $pdo->query("SELECT RELEASE_LOCK('ith_admin_consent_schema')"); }
} catch (\Throwable $e) {
    fwrite(STDERR,"Consent ledger migration failed. Check database configuration and privileges.\n");exit(1);
}
