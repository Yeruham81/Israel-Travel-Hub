<?php
declare(strict_types=1);

namespace ITH\Admin;

require_once __DIR__.'/BackupStorage.php';

// Fixed server-side paths only. No user-selected directory or file names.
function backup_directory_state(string $path): string {
    clearstatcache(true,$path);
    if (is_link($path)) return 'unavailable';
    if (!file_exists($path)) return 'missing';
    if (!is_dir($path)||!is_readable($path)||realpath($path)!==$path) return 'unavailable';
    return 'ready';
}
function backup_regular_marker(string $path): bool {
    return !is_link($path)&&is_file($path);
}

// Logical file size, not filesystem allocation or account quota. Never follow
// symlinks; bound work per request and report unknown instead of partial size.
function backup_snapshot_size(string $directory,int &$remaining): ?int {
    if ($remaining<=0) return null;
    $sum=0;
    try {
        $stack=[$directory];
        while ($stack) {
            $dir=array_pop($stack);
            if (backup_directory_state($dir)!=='ready') return null;
            $iterator=new \FilesystemIterator($dir,\FilesystemIterator::SKIP_DOTS);
            foreach ($iterator as $entry) {
                if (--$remaining<0) return null;
                $path=$entry->getPathname();
                $s=@lstat($path);
                if (!$s) return null;
                $type=$s['mode']&0170000;
                if ($type===0040000) $stack[]=$path;
                elseif ($type===0100000) $sum+=(int)$s['size'];
                else return null;
            }
        }
    } catch (\Throwable $e) { return null; }
    return $sum;
}
function backup_deployment_inventory(string $domain,string $kind,int $limit=30): array {
    if (!in_array($kind,['website','admin'],true)) throw new \InvalidArgumentException('Unknown snapshot kind');
    $root=$domain.'/'.($kind==='website'?'deployment-backups':'private-admin-backups');
    $state=backup_directory_state($root);
    $result=['state'=>$state,'rows'=>[],'total'=>0,'unknown'=>0,'truncated'=>false];
    if ($state!=='ready') return $result;
    $entries=@scandir($root);
    if ($entries===false) { $result['state']='unavailable'; return $result; }
    $names=[];
    foreach ($entries as $id) {
        if (in_array($id,['.','..'],true)||($kind==='website'&&$id==='.asset-catalog.json'&&backup_regular_marker($root.'/'.$id))) continue;
        $pattern=$kind==='website'?'/^\d{8,15}-[1-9]\d{0,2}$/D':'/^\d{8,15}(?:-[1-9]\d{0,2})?$/D';
        if (!preg_match($pattern,$id)||backup_directory_state($root.'/'.$id)!=='ready') {
            $result['unknown']++; continue;
        }
        $mtime=@filemtime($root.'/'.$id);
        if ($mtime===false) { $result['unknown']++; continue; }
        $names[]=['id'=>$id,'mtime'=>$mtime];
    }
    usort($names,fn($a,$b)=>[$b['mtime'],$b['id']] <=> [$a['mtime'],$a['id']]);
    $result['total']=count($names);
    $result['truncated']=count($names)>$limit;
    $remaining=20000;
    foreach (array_slice($names,0,$limit) as $entry) {
        $dir=$root.'/'.$entry['id'];
        $manifest=$kind==='website'&&backup_regular_marker($dir.'/.asset-manifest');
        $success=backup_regular_marker($dir.'/.successful');
        $web=$kind==='admin'&&backup_directory_state($dir.'/web')==='ready';
        $src=$kind==='admin'&&backup_directory_state($dir.'/src')==='ready';
        $bin=$kind==='admin'&&backup_directory_state($dir.'/bin')==='ready';
        $schema=$kind==='admin'&&backup_regular_marker($dir.'/schema.sql');
        $result['rows'][]=[
            'id'=>$entry['id'],'modified_at'=>gmdate('Y-m-d H:i:s',$entry['mtime']),
            'bytes'=>backup_snapshot_size($dir,$remaining),
            'manifest'=>$manifest,'success'=>$success,'web'=>$web,'src'=>$src,'bin'=>$bin,'schema'=>$schema,
        ];
    }
    return $result;
}
function backup_database_inventory(string $domain): array {
    $root=$domain.'/private-admin-db-backups';
    $state=backup_directory_state($root);
    $result=['state'=>$state,'rows'=>[],'total'=>0,'unknown'=>0,'truncated'=>false];
    if ($state!=='ready') return $result;
    try {
        $inventory=backup_inventory($root);
        $plan=backup_retention_plan($inventory['rows']);
        $result['total']=count($inventory['rows']);
        $result['unknown']=$inventory['unknown'];
        $result['truncated']=$result['total']>100;
        foreach (array_slice($inventory['rows'],0,100) as $row) {
            // Do not rehash or decompress sensitive backups on an ordinary page view.
            $row['retained']=in_array($row['id'],$plan['keep'],true);
            unset($row['sha256']);
            $result['rows'][]=$row;
        }
    } catch (\Throwable $e) { $result['state']='unavailable'; }
    return $result;
}
function backup_display_size(?int $bytes): string {
    if ($bytes===null) return 'Unavailable';
    if ($bytes<1024) return $bytes.' B';
    foreach ([1073741824=>'GiB',1048576=>'MiB',1024=>'KiB'] as $unit=>$label)
        if ($bytes>=$unit) return number_format($bytes/$unit,2).' '.$label;
    return 'Unavailable';
}
function backup_view_filter(mixed $value): string {
    return is_string($value)&&in_array($value,['all','database','website','admin'],true)?$value:'all';
}
