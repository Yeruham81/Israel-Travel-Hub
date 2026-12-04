<?php
declare(strict_types=1);

namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

const DB_BACKUP_KEEP = ['daily'=>14,'weekly'=>8,'monthly'=>6,'manual'=>5,'pre-schema'=>5];
const DB_BACKUP_RESERVE = 268435456; // 256 MiB filesystem reserve.
const DB_BACKUP_BUDGET = 2147483648; // 2 GiB compressed database backup budget.

function backup_safe_stat(string $path, int $mode, bool $directory): array {
    clearstatcache(true, $path);
    $s = @lstat($path);
    $type = $directory ? 0040000 : 0100000;
    if (!$s || ($s['mode'] & 0170000) !== $type || ($s['mode'] & 0777) !== $mode
        || (!$directory && $s['nlink'] !== 1)) throw new RuntimeException('Unsafe backup entry');
    return $s;
}

function backup_inventory(string $root): array {
    $owner = backup_safe_stat($root, 0700, true)['uid'];
    if (realpath($root) !== $root || basename($root) !== 'private-admin-db-backups')
        throw new RuntimeException('Unsafe backup root');
    $entries = scandir($root);
    if ($entries === false) throw new RuntimeException('Backup inventory unavailable');
    $rows = []; $unknown = 0; $bytes = 0;
    foreach ($entries as $id) {
        if (in_array($id, ['.','..','.lock'], true)) continue;
        try {
            if (!preg_match('/^db-\d{8}T\d{6}Z-[A-Za-z0-9]{12}$/D', $id)) throw new RuntimeException('Unknown entry');
            $dir = $root.'/'.$id;
            if (backup_safe_stat($dir, 0700, true)['uid'] !== $owner) throw new RuntimeException('Owner mismatch');
            if (scandir($dir) !== ['.','..','database.sql.gz','manifest.json']) throw new RuntimeException('Unexpected bundle contents');
            $manifest = backup_safe_stat($dir.'/manifest.json', 0600, false);
            $data = backup_safe_stat($dir.'/database.sql.gz', 0600, false);
            if ($manifest['uid'] !== $owner || $data['uid'] !== $owner || $manifest['size'] > 8192) throw new RuntimeException('Unsafe files');
            $m = json_decode((string)file_get_contents($dir.'/manifest.json'), true, 16, JSON_THROW_ON_ERROR);
            if (($m['format_version']??null)!==1 || ($m['type']??null)!=='database'
                || ($m['file']??null)!=='database.sql.gz' || ($m['compression']??null)!=='gzip'
                || !in_array($m['kind']??null,['manual','scheduled','pre-schema'],true)
                || ($m['bytes']??null)!==$data['size'] || $data['size']<20
                || !is_string($m['sha256']??null) || !preg_match('/^[a-f0-9]{64}$/D',$m['sha256'])
                || !is_int($m['base_tables']??null) || $m['base_tables']<1
                || !is_string($m['created_at']??null)) throw new RuntimeException('Invalid manifest');
            $date = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s\Z',$m['created_at'],new DateTimeZone('UTC'));
            if (!$date || $date->format('Y-m-d\TH:i:s\Z')!==$m['created_at'] || $date->getTimestamp()>time()+300
                || abs($date->getTimestamp()-(int)$data['mtime'])>86400) throw new RuntimeException('Invalid timestamp');
            $rows[] = ['id'=>$id,'kind'=>$m['kind'],'date'=>$date,'sha256'=>$m['sha256'],'bytes'=>$data['size'],
                'verified_at'=>is_string($m['verified_at']??null)&&preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/D',$m['verified_at'])?$m['verified_at']:null,
                'verification'=>in_array($m['verification']??null,['passed','failed'],true)?$m['verification']:null];
            $bytes += $data['size']+$manifest['size'];
        } catch (\Throwable $error) { $unknown++; }
    }
    usort($rows, fn($a,$b)=>[$b['date']->getTimestamp(),$b['id']] <=> [$a['date']->getTimestamp(),$a['id']]);
    return ['rows'=>$rows,'unknown'=>$unknown,'bytes'=>$bytes];
}

// A single scheduled snapshot may satisfy several calendar buckets.
function backup_retention_plan(array $rows): array {
    $keep=[]; $buckets=['daily'=>[],'weekly'=>[],'monthly'=>[],'manual'=>[],'pre-schema'=>[]];
    foreach ($rows as $r) {
        $kind=$r['kind']; $id=$r['id']; $date=$r['date'];
        $keys=$kind==='scheduled'
            ? ['daily'=>$date->format('Y-m-d'),'weekly'=>$date->format('o-W'),'monthly'=>$date->format('Y-m')]
            : [$kind=>$id];
        foreach ($keys as $group=>$key) {
            if (!isset($buckets[$group][$key]) && count($buckets[$group])<DB_BACKUP_KEEP[$group]) {
                $buckets[$group][$key]=$id; $keep[$id]=true;
            }
        }
    }
    return ['keep'=>array_keys($keep),'prune'=>array_values(array_map(fn($r)=>$r['id'],array_filter($rows,fn($r)=>!isset($keep[$r['id']]))))];
}

function backup_storage_limit(string $root, array $inventory, array $config): int {
    $reserve=$config['backup_min_free_bytes']??DB_BACKUP_RESERVE;
    $budget=$config['backup_max_storage_bytes']??DB_BACKUP_BUDGET;
    if (!is_int($reserve)||$reserve<DB_BACKUP_RESERVE||!is_int($budget)||$budget<1048576)
        throw new RuntimeException('Invalid storage settings');
    // Unknown content is not counted reliably. Do not create or prune until reviewed.
    if ($inventory['unknown']>0) throw new RuntimeException('Unknown backup entries require review');
    $free=disk_free_space($root);
    if ($free===false) throw new RuntimeException('Free space unavailable');
    return (int)max(0,min($free-$reserve,$budget-$inventory['bytes']-8192));
}

function backup_integrity(string $root,array $row): bool {
    return hash_equals($row['sha256'],(string)hash_file('sha256',$root.'/'.$row['id'].'/database.sql.gz'));
}

// Caller holds the common backup lock. Refuse any pruning if a bundle is
// unknown or a retained checksum is wrong; never recurse or follow links.
function backup_prune(string $root,string $fresh): int {
    $inventory=backup_inventory($root);
    if ($inventory['unknown']>0) throw new RuntimeException('Unknown entries');
    $plan=backup_retention_plan($inventory['rows']);
    if (!in_array($fresh,$plan['keep'],true)) throw new RuntimeException('New backup not retained');
    foreach ($inventory['rows'] as $row) {
        if (!backup_integrity($root,$row)) throw new RuntimeException('Backup integrity mismatch');
    }
    $removed=0;
    foreach ($plan['prune'] as $id) {
        $dir=$root.'/'.$id;
        if (scandir($dir)!==['.','..','database.sql.gz','manifest.json']) throw new RuntimeException('Changed bundle');
        backup_safe_stat($dir,0700,true);
        backup_safe_stat($dir.'/manifest.json',0600,false);
        backup_safe_stat($dir.'/database.sql.gz',0600,false);
        // Rename first to remove the bundle from the valid inventory atomically.
        $trash=$root.'/.prune-'.$id;
        if (file_exists($trash)||is_link($trash)||!rename($dir,$trash)) throw new RuntimeException('Cannot isolate expired bundle');
        if (!unlink($trash.'/database.sql.gz')||!unlink($trash.'/manifest.json')||!rmdir($trash))
            throw new RuntimeException('Expired backup cleanup incomplete');
        $removed++;
    }
    return $removed;
}
