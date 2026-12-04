<?php
declare(strict_types=1);
namespace ITH\Admin;

if (PHP_SAPI!=='cli') { http_response_code(404);exit(1); }
require_once dirname(__DIR__).'/src/Core.php';
$check=$argc===2&&$argv[1]==='--check';
if($argc!==1&&!$check){fwrite(STDERR,"Invalid migration mode.\n");exit(1);}

try {
    $pdo=db();
    $lock=$pdo->query("SELECT GET_LOCK('ith_admin_user_access_schema', 15)")->fetchColumn();
    if ((int)$lock!==1) throw new \RuntimeException('Migration lock unavailable.');
    try {
        $columns=array_column(query_all("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='admin_users'"),'COLUMN_NAME');
        if (!$columns) throw new \RuntimeException('Initialize the admin database first.');
        $definitions=[
            'full_name'=>'VARCHAR(120) NULL',
            'email'=>'VARCHAR(254) NULL',
            'must_change_password'=>'TINYINT(1) NOT NULL DEFAULT 0',
            'password_changed_at'=>'DATETIME NULL',
            'deleted_at'=>'DATETIME NULL',
        ];
        $add=[];
        foreach ($definitions as $name=>$definition) if (!in_array($name,$columns,true)) $add[]='ADD COLUMN '.$name.' '.$definition;
        if ($check) { echo $add?"NEEDED\n":"READY\n"; exit(0); }
        if ($add) $pdo->exec('ALTER TABLE admin_users '.implode(', ',$add));
        echo "User access schema ready; existing users and passwords preserved.\n";
    } finally { $pdo->query("SELECT RELEASE_LOCK('ith_admin_user_access_schema')"); }
} catch (\Throwable $e) {
    fwrite(STDERR,"User access migration failed. Existing accounts were not intentionally modified. Check database configuration and privileges.\n");exit(1);
}
