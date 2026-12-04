<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/BackupInventory.php';
require_once __DIR__.'/BackupControl.php';

function backup_health(string $domain,array $cfg,int $now): array {
    $root=$domain.'/private-admin-db-backups';
    $state=backup_directory_state($root);
    $r=['state'=>$state,'count'=>null,'bytes'=>null,'budget'=>null,'latest'=>null,'scheduled'=>null,'verified'=>null,'checks'=>[]];
    $checks=[];
    foreach(['storage','integrity','manual'] as $key) $checks[$key]=['status'=>'unknown','note'=>'No recorded evidence','at'=>$now];
    $mark=static function(string $key,string $status,string $note,?int $at=null)use(&$checks,$now):void{
        $checks[$key]=['status'=>$status,'note'=>$note,'at'=>$at??$now];
    };
    if($state==='ready') {
        try {
            // If a writer holds the common lock, do not mistake staging for corruption.
            $lock=backup_open_lock($root,'.lock');
            try {
                $inv=backup_inventory($root);
                $r['count']=count($inv['rows']);
                $r['bytes']=$inv['unknown']===0?$inv['bytes']:null;
                $r['latest']=$inv['rows']?$inv['rows'][0]['date']->getTimestamp():null;
                $bad=0;
                foreach($inv['rows'] as $row) {
                    if($row['kind']==='scheduled'&&$r['scheduled']===null)$r['scheduled']=$row['date']->getTimestamp();
                    if(($row['verification']??null)==='failed')$bad++;
                    if(($row['verification']??null)==='passed'&&!empty($row['verified_at'])) {
                        $stamp=strtotime($row['verified_at']);
                        if($stamp!==false&&$stamp<=$now&&$stamp>($r['verified']??0))$r['verified']=$stamp;
                    }
                }
                if($bad||$inv['unknown']) $mark('integrity','fault','Failed checksum or unrecognized entries require review');
                elseif($r['verified']!==null)$mark('integrity','healthy','Recorded checksum match; not a restore test');
                $budget=$cfg['backup_max_storage_bytes']??DB_BACKUP_BUDGET;
                $reserve=$cfg['backup_min_free_bytes']??DB_BACKUP_RESERVE;
                if(!is_int($budget)||$budget<1048576||!is_int($reserve)||$reserve<DB_BACKUP_RESERVE)
                    $mark('storage','fault','Invalid backup storage configuration');
                else {
                    $r['budget']=$budget;$free=disk_free_space($root);
                    if($r['bytes']!==null&&$free!==false) {
                        if($r['bytes']>=$budget*.85||$free<$reserve+1048576)$mark('storage','fault','Backup budget at least 85% used or filesystem reserve at risk');
                        else $mark('storage','healthy','Within configured backup budget and filesystem reserve');
                    }
                }
            } finally {fclose($lock);}
        } catch(\Throwable $e) {
            $mark('integrity','unknown','Backup inventory or lock unavailable; retry when idle');
        }
    } elseif($state==='unavailable') $mark('integrity','fault','Database backup storage unavailable');
    try {
        $request=backup_manual_state($domain.'/private-admin');
        if($request) {
            $status=$request['status'];$age=max(0,$now-$request['updated']);
            if(in_array($status,['failed','partial','interrupted'],true)||($status==='queued'&&$age>900)||($status==='running'&&$age>1800))
                $mark('manual','fault','Manual backup request failed, incomplete or overdue',$request['updated']);
            elseif($status==='success')$mark('manual','healthy','Manual backup completion recorded',$request['updated']);
            else $mark('manual','unknown','Manual backup request '.$status);
        }
    } catch(\Throwable $e){$mark('manual','fault','Manual request state unavailable');}
    $r['checks']=$checks;
    return $r;
}
