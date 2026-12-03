<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/JobMonitor.php';
require_once __DIR__.'/TechnicalLog.php';

const LOG_HISTORY_LIMIT=5000;
function log_history_filters(array $q,string $prefix,int $now): array {
    $get=static fn($key,$length)=>is_string($q[$prefix.$key]??null)?mb_substr(trim($q[$prefix.$key]),0,$length):'';
    $date=static function(string $v): string {
        if(!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v)) return '';
        [$y,$m,$d]=explode('-',$v);return checkdate((int)$m,(int)$d,(int)$y)?$v:'';
    };
    $first=gmdate('Y-m-d',$now-364*86400);$today=gmdate('Y-m-d',$now);
    $from=array_key_exists($prefix.'from',$q)?$date($get('from',10)):gmdate('Y-m-d',$now-29*86400);
    $to=array_key_exists($prefix.'to',$q)?$date($get('to',10)):$today;
    $from=max($first,$from?:$first);$to=min($today,$to?:$today);
    $size=filter_var($q[$prefix.'size']??25,FILTER_VALIDATE_INT);
    $page=filter_var($q[$prefix.'p']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>10000]]);
    return ['from'=>$from,'to'=>$to,'q'=>$get('q',120),'component'=>$get('component',160),'status'=>$get('status',24),'source'=>$get('source',40),
        'dir'=>$get('dir',4)==='asc'?'asc':'desc','size'=>in_array($size,[25,50,100],true)?$size:25,'p'=>$page?:1];
}
function log_history_query(array $f,string $prefix): array {
    $q=[];foreach($f as $key=>$value) $q[$prefix.$key]=$value;return $q;
}
function log_history_select(array $rows,array $f): array {
    if($f['from']>$f['to']) return [];
    $rows=array_values(array_filter($rows,static function($r) use($f) {
        foreach(['component','status','source'] as $key) if($f[$key]!==''&&$f[$key]!==$r[$key]) return false;
        return $r['day']>=$f['from']&&$r['day']<=$f['to']&&($f['q']===''||mb_stripos($r['component'].' '.$r['status'].' '.$r['source'].' '.$r['description'],$f['q'])!==false);
    }));
    usort($rows,static function($a,$b) use($f) {
        $order=[$a['last'],$a['key']]<=>[$b['last'],$b['key']];return $f['dir']==='asc'?$order:-$order;
    });
    return $rows;
}
function log_incident_normalize(array $r): array {
    return ['key'=>hash('sha256',$r['day'].'|'.$r['source'].'|'.$r['code']),'day'=>$r['day'],'component'=>$r['component'],'status'=>$r['severity'],
        'source'=>$r['source'],'description'=>$r['message'],'first'=>$r['first'],'last'=>$r['last'],'count'=>$r['count'],'duration'=>null];
}
function log_task_normalize(array $r): array {
    $spec=job_catalog()[$r['job_name']]??null;$d=$spec?job_decode($r):null;
    $started=job_stamp($r['observed_at'])??0;
    return ['key'=>(string)(int)$r['id'],'day'=>gmdate('Y-m-d',$started),'component'=>$spec['label']??'Legacy event','status'=>$d['outcome']??'unknown',
        'source'=>$d['mode']??'unknown','description'=>$d?job_metrics_text($d['metrics']):'Unstructured historical details not displayed.',
        'first'=>$started,'last'=>$started,'finished'=>$d['finished']??null,'duration'=>$d['duration']??null,'count'=>1];
}
function log_history_report(array $user,string $type,array $f,int $now): array {
    require_permission($user,'jobs');
    if($f['from']>$f['to']) return ['rows'=>[],'options'=>[],'warnings'=>['Choose a valid date range.']];
    $warnings=[];
    if($type==='incidents') {
        $days=(int)floor((strtotime(gmdate('Y-m-d',$now).' UTC')-strtotime($f['from'].' UTC'))/86400)+1;
        $report=technical_log_rows($user,$now,$days);
        $rows=array_map(__NAMESPACE__.'\\log_incident_normalize',$report['rows']);$warnings=$report['warnings'];
    } elseif($type==='tasks') {
        $raw=query_all('SELECT id,job_name,status,details,observed_at FROM admin_job_events WHERE observed_at>=? AND observed_at<? ORDER BY observed_at DESC,id DESC LIMIT 5001',
            [$f['from'].' 00:00:00',gmdate('Y-m-d',strtotime($f['to'].' UTC')+86400).' 00:00:00']);
        if(count($raw)>LOG_HISTORY_LIMIT) {array_pop($raw);$warnings[]='History limited to the newest 5,000 matching date-range records.';}
        $rows=array_map(__NAMESPACE__.'\\log_task_normalize',$raw);
    } else throw new \RuntimeException('Unknown history type.');
    $options=[];
    foreach(['component','status','source'] as $field) {
        $options[$field]=[''=>'All'];
        foreach($rows as $r) $options[$field][$r[$field]]=ucfirst(str_replace('_',' ',$r[$field]));
        asort($options[$field],SORT_NATURAL|SORT_FLAG_CASE);
        if($f[$field]!==''&&!isset($options[$field][$f[$field]])) $options[$field][$f[$field]]=$f[$field];
    }
    return ['rows'=>log_history_select($rows,$f),'options'=>$options,'warnings'=>$warnings];
}
function log_history_csv_cell(string $s): string {
    return preg_match('/^[\x00-\x20]*[=+\-@]|^[\t\r\n]/',$s)?"'".$s:$s;
}
function log_history_values(array $r,string $type): array {
    if($type==='incidents') return [job_time($r['last']),job_time($r['first']),$r['day'],$r['component'],$r['status'],$r['source'],$r['description'],(string)$r['count']];
    return [job_time($r['first']),isset($r['finished'])?job_time($r['finished']):'', $r['component'],$r['status'],$r['source'],$r['duration']===null?'':(string)$r['duration'],$r['description']];
}
function write_log_history_csv($stream,array $rows,string $type): int {
    fwrite($stream,"\xEF\xBB\xBF");
    fputcsv($stream,$type==='incidents'?['Last observed','First observed','UTC group date','Component','Severity','Source','Description','Occurrences']:['Started','Finished','Task','Result','Mode','Duration seconds','Details'],',','"','');
    foreach($rows as $r) fputcsv($stream,array_map(__NAMESPACE__.'\\log_history_csv_cell',log_history_values($r,$type)),',','"','');
    return count($rows);
}
function export_log_history(array $user,string $type,array $q): never {
    require_permission($user,'jobs');
    $now=time();$f=log_history_filters($q,$type==='incidents'?'tl_':'th_',$now);
    $report=log_history_report($user,$type,$f,$now);
    session_write_close();
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="'.$type.'-'.gmdate('Y-m-d',$now).'.csv"');
    header('Cache-Control: private, no-store, max-age=0');
    if($report['warnings']) header('X-ITH-History-Partial: true');
    $stream=fopen('php://output','wb');
    if(!$stream) throw new \RuntimeException('CSV export unavailable.');
    $count=write_log_history_csv($stream,$report['rows'],$type);fclose($stream);
    audit_best_effort((int)$user['id'],'export','jobs',null,['records'=>$count]);exit;
}
/** Only the private journal's own regular daily files are eligible. UTC dates.
 * Do not follow symlinks or touch unrelated files. */
function log_prune_private(string $private,int $now): int {
    $dir=$private.'/technical-events';
    if(!is_dir($dir)||is_link($dir)||is_link($private)||is_link($dir.'/.lock')) return 0;
    $mask=umask(0077);try {$lock=@fopen($dir.'/.lock','c');}finally{umask($mask);}
    if(!$lock) return 0;
    try {
        if(!flock($lock,LOCK_EX|LOCK_NB)) return 0;
        $cutoff=gmdate('Y-m-d',$now-364*86400);$count=0;
        foreach(new \DirectoryIterator($dir) as $entry) {
            if($entry->isLink()||!$entry->isFile()||!preg_match('/^(\d{4}-\d{2}-\d{2})\.json$/D',$entry->getFilename(),$m)||$m[1]>=$cutoff) continue;
            if(technical_read_day($entry->getPathname(),$m[1])!==null&&@unlink($entry->getPathname())) $count++;
        }
        return $count;
    } finally {flock($lock,LOCK_UN);fclose($lock);}
}
/** Only validated structured job records are pruned, never imported legacy rows.
 * Keep the latest scheduled record and latest scheduled success per task
 * so an old last-known result remains visible as stale, not lost. */
function log_prune_tasks(\PDO $pdo,int $now): int {
    $keep=[];$catalog=job_catalog();
    $q=$pdo->prepare('SELECT id,status,details,observed_at FROM admin_job_events WHERE job_name=? ORDER BY observed_at DESC,id DESC LIMIT 100');
    $s=$pdo->prepare("SELECT id,status,details,observed_at FROM admin_job_events WHERE job_name=? AND status='success' ORDER BY observed_at DESC,id DESC LIMIT 100");
    foreach($catalog as $key=>$spec) {
        foreach([$q,$s] as $stmt) {
            $stmt->execute([$key]);foreach($stmt->fetchAll() as $r) {
                $d=job_decode($r);if($d&&$d['mode']==='scheduled') {$keep[(int)$r['id']]=true;break;}
            }
        }
    }
    $names=array_keys($catalog);$placeholders=implode(',',array_fill(0,count($names),'?'));
    $q=$pdo->prepare("SELECT id,job_name,status,details,observed_at FROM admin_job_events WHERE job_name IN ($placeholders) AND observed_at<? AND id>? ORDER BY id LIMIT 1000");
    $delete=$pdo->prepare('DELETE FROM admin_job_events WHERE id=? AND status=? AND details=?');
    $cursor=0;$removed=0;$cutoff=gmdate('Y-m-d H:i:s',$now-90*86400);
    // Bound maintenance work per execution; later runs handle remaining data.
    for($batch=0;$batch<20;$batch++) {
        $q->execute([...$names,$cutoff,$cursor]);$rows=$q->fetchAll();
        foreach($rows as $r) {
            $cursor=(int)$r['id'];if(isset($keep[$cursor])) continue;
            $d=job_decode($r);if(!$d) continue;
            $age=$now-($d['finished']??$d['started']);
            $days=in_array($d['outcome'],['success','skipped','disabled','busy'],true)?90:365;
            if($age<=$days*86400) continue;
            $delete->execute([$cursor,$r['status'],$r['details']]);$removed+=$delete->rowCount();
        }
        if(count($rows)<1000) break;
    }
    return $removed;
}

function write_github_history_csv($stream,array $rows,bool $stale,?int $fetched): int {
    fwrite($stream,"\xEF\xBB\xBF");fputcsv($stream,['Created','Workflow','Branch','Scope','Trigger','Result','Approx. duration seconds','Run URL','Snapshot state','Fetched'],',','"','');
    foreach($rows as $r) {
        $values=[israel_time($r['created_at']),$r['name'],$r['branch'],github_monitor_scope($r),$r['event'],$r['status'],$r['duration']===null?'':(string)$r['duration'],$r['url'],$stale?'Stale':'Current',job_time($fetched)];
        fputcsv($stream,array_map(__NAMESPACE__.'\\log_history_csv_cell',$values),',','"','');
    }
    return count($rows);
}
function export_github_history(array $user,array $q): never {
    require_permission($user,'jobs');
    $snapshot=github_recent_runs();
    if(!$snapshot['connected']&&!$snapshot['stale']) {
        http_response_code(503);echo 'GitHub history unavailable.';exit;
    }
    $rows=github_monitor_matches($snapshot['runs'],github_monitor_filters($q));
    session_write_close();
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="github-actions-'.gmdate('Y-m-d').'.csv"');
    header('Cache-Control: private, no-store, max-age=0');
    $stream=fopen('php://output','wb');if(!$stream) throw new \RuntimeException('CSV export unavailable.');
    $count=write_github_history_csv($stream,$rows,$snapshot['stale'],$snapshot['fetched_at']);fclose($stream);
    audit_best_effort((int)$user['id'],'export','jobs',null,['records'=>$count]);exit;
}
