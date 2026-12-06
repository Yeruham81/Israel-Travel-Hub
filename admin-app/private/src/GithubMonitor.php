<?php
declare(strict_types=1);
namespace ITH\Admin;

const GH_MONITOR_ORIGIN='https://api.github.com/repos/Yeruham81/Israel-Travel-Hub';
const GH_MONITOR_TTL=120;
const GH_MONITOR_STALE=86400;
function github_monitor_catalog(): array {
    return [
        'full-project-validation.yml'=>['name'=>'Full Project Validation','type'=>'validation','main'=>true],
        'admin-php-validation.yml'=>['name'=>'Admin PHP validation','type'=>'validation','main'=>false],
        'deploy-hostinger-premium.yml'=>['name'=>'Static website deployment','type'=>'deployment','main'=>true],
        'admin-hostinger-deploy.yml'=>['name'=>'Admin deployment','type'=>'deployment','main'=>true],
        'dependency-security-audit.yml'=>['name'=>'Dependency Security Audit','type'=>'maintenance','main'=>true],
        'published-security-headers.yml'=>['name'=>'Published Site Security Header Check','type'=>'maintenance','main'=>true],
        'refresh-public-exchange-rates.yml'=>['name'=>'Legacy FX workflow','type'=>'maintenance','main'=>true],
    ];
}
function github_monitor_time($s): ?string {
    if (!is_string($s)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/D',$s)) return null;
    try { $d=new \DateTimeImmutable($s);return $d->format('Y-m-d\TH:i:s\Z')===$s?$s:null; }
    catch (\Throwable $e) { return null; }
}
function github_monitor_run(array $r): ?array {
    $id=$r['id']??null;$attempt=$r['run_attempt']??1;
    if (!is_int($id)||$id<1||!is_int($attempt)||$attempt<1) return null;
    $created=github_monitor_time($r['created_at']??null);
    if ($created===null) return null;
    $path=explode('@',(string)($r['path']??''),2)[0];
    $file=preg_match('~^\.github/workflows/([A-Za-z0-9_.-]+\.ya?ml)$~D',$path,$m)?$m[1]:'';
    $status=$r['status']??null;$conclusion=$r['conclusion']??null;
    $states=['queued','in_progress','completed','requested','waiting','pending'];
    $results=['success','failure','cancelled','skipped','neutral','timed_out','action_required','stale','startup_failure'];
    if (!in_array($status,$states,true)) $status='unknown';
    $result=$status==='completed'?(in_array($conclusion,$results,true)?$conclusion:'unknown'):$status;
    $start=github_monitor_time($r['run_started_at']??null);$updated=github_monitor_time($r['updated_at']??null);
    $duration=$status==='completed'&&$start&&$updated&&$updated>=$start?strtotime($updated)-strtotime($start):null;
    $event=$r['event']??'';
    if (!is_string($event)||!preg_match('/^[a-z_]{1,40}$/D',$event)) $event='unknown';
    $name=$r['name']??'';$branch=$r['head_branch']??'';
    $catalog=github_monitor_catalog();
    $type=$catalog[$file]['type']??'other';
    return ['id'=>$id,'attempt'=>$attempt,'file'=>$file,'name'=>is_string($name)&&$name!==''?mb_substr($name,0,160):($catalog[$file]['name']??'Workflow'),
        'head_sha'=>is_string($r['head_sha']??null)&&preg_match('/^[a-f0-9]{40}$/D',$r['head_sha'])?$r['head_sha']:null,
        'status'=>$result,'branch'=>is_string($branch)?mb_substr($branch,0,160):'','created_at'=>$created,
        'started_at'=>$start,'updated_at'=>$updated,'duration'=>$duration,'event'=>$event,'type'=>$type,
        'url'=>'https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/'.$id];
}
function github_monitor_scope(array $r): string {
    if ($r['branch']!=='main'||in_array($r['event'],['pull_request','pull_request_target'],true)) return 'development';
    if ($r['type']==='deployment') return 'deployment';
    if ($r['type']==='validation') return 'main_validation';
    return 'maintenance';
}
/** Only a completed upload/deployment marker step proves an actual deployment.
 * A successful workflow alone may be audit-only, dry-run, IndexNow-only or skipped. */
function github_monitor_deploy_evidence(array $run,array $payload): string {
    $step=match($run['file']) {
        'deploy-hostinger-premium.yml'=>'Record verified deployed commit privately for SEO publishing',
        'admin-hostinger-deploy.yml'=>'Upload app only when explicitly approved',
        default=>null,
    };
    if ($step===null||$run['branch']!=='main'||$run['status']!=='success'||!is_array($payload['jobs']??null)) return 'unverified';
    foreach ($payload['jobs'] as $job) {
        if (!is_array($job)||!is_array($job['steps']??null)) continue;
        foreach($job['steps'] as $s) {
            if (($s['name']??null)===$step&&($s['conclusion']??null)==='success') return 'confirmed';
        }
    }
    return 'unverified';
}
/** Request only fixed repository endpoints. Concurrent bounded requests; no arbitrary URLs. */
function github_monitor_fetch(array $paths,string $token): array {
    if (!function_exists('curl_multi_init')) return [];
    $multi=curl_multi_init();$handles=[];$bodies=[];
    try {
        foreach($paths as $key=>$path) {
            if (!is_string($path)||!preg_match('~^/actions/(?:runs\?per_page=100|workflows/[A-Za-z0-9_.-]+\.ya?ml/runs\?per_page=10(?:&branch=main)?|runs/[1-9]\d*/attempts/[1-9]\d*/jobs\?per_page=50)$~D',$path)) continue;
            $ch=curl_init(GH_MONITOR_ORIGIN.$path);if($ch===false) continue;
            $bodies[$key]='';
            curl_setopt_array($ch,[CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>7,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
                CURLOPT_HTTPHEADER=>['Accept: application/vnd.github+json','X-GitHub-Api-Version: 2022-11-28','Authorization: Bearer '.$token,'User-Agent: Israel-Travel-Hub-Admin'],
                CURLOPT_WRITEFUNCTION=>static function($ch,string $part) use (&$bodies,$key): int {
                    if(strlen($bodies[$key])+strlen($part)>4000000) return 0;
                    $bodies[$key].=$part;return strlen($part);
                }]);
            curl_multi_add_handle($multi,$ch);$handles[$key]=$ch;
        }
        if(!$handles) return [];
        do {
            do { $code=curl_multi_exec($multi,$running); } while($code===CURLM_CALL_MULTI_PERFORM);
            if($running&&$code===CURLM_OK&&curl_multi_select($multi,0.5)===-1) usleep(10000);
        } while($running&&$code===CURLM_OK);
        $result=[];
        foreach($handles as $key=>$ch) {
            if(curl_errno($ch)!==0||(int)curl_getinfo($ch,CURLINFO_HTTP_CODE)!==200) continue;
            try { $d=json_decode($bodies[$key],true,32,JSON_THROW_ON_ERROR);if(is_array($d)) $result[$key]=$d; } catch(\Throwable $e) {}
        }
        return $result;
    } finally {
        foreach($handles as $ch) { curl_multi_remove_handle($multi,$ch);curl_close($ch); }
        curl_multi_close($multi);
    }
}
function github_monitor_normalize_list(array $payload,?string $file=null): ?array {
    if(!is_array($payload['workflow_runs']??null)||!array_is_list($payload['workflow_runs'])) return null;
    $out=[];
    foreach(array_slice($payload['workflow_runs'],0,100) as $item) {
        if(!is_array($item)) continue;
        $r=github_monitor_run($item);
        if($r===null||($file!==null&&$r['file']!==$file)) continue;
        $out[]=$r;
    }
    return $out;
}
function github_monitor_collect(string $token,?callable $fetch=null): ?array {
    $fetch??=__NAMESPACE__.'\\github_monitor_fetch';
    $paths=['recent'=>'/actions/runs?per_page=100'];
    $catalog=github_monitor_catalog();
    foreach($catalog as $file=>$spec) $paths[$file]='/actions/workflows/'.$file.'/runs?per_page=10'.($spec['main']?'&branch=main':'');
    $responses=$fetch($paths,$token);
    $recent=github_monitor_normalize_list($responses['recent']??[]);
    if($recent===null) return null;
    $groups=[];$evidencePaths=[];$candidates=[];
    foreach($catalog as $file=>$spec) {
        $rows=github_monitor_normalize_list($responses[$file]??[],$file);
        $groups[$file]=['available'=>$rows!==null,'latest'=>$rows[0]??null,'confirmed'=>null];
        if($spec['type']!=='deployment'||$rows===null) continue;
        // Verify up to three recent successful candidates per deployment workflow.
        foreach(array_slice(array_values(array_filter($rows,static fn($r)=>$r['status']==='success'&&github_monitor_scope($r)==='deployment')),0,3) as $r) {
            $key=$file.':'.$r['id'].':'.$r['attempt'];$candidates[$key]=$r;
            $evidencePaths[$key]='/actions/runs/'.$r['id'].'/attempts/'.$r['attempt'].'/jobs?per_page=50';
        }
    }
    $evidence=$evidencePaths?$fetch($evidencePaths,$token):[];
    foreach($candidates as $key=>$run) {
        if(github_monitor_deploy_evidence($run,$evidence[$key]??[])==='confirmed'&&$groups[$run['file']]['confirmed']===null) $groups[$run['file']]['confirmed']=$run;
    }
    return ['runs'=>$recent,'groups'=>$groups];
}
/** Private cache only. No tokens, provider response bodies or raw job logs saved. */
function github_monitor_cache_read(string $file,int $now): ?array {
    if(is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,1000001);
    if(!is_string($raw)||strlen($raw)>1000000) return null;
    try {
        $d=json_decode($raw,true,24,JSON_THROW_ON_ERROR);
        if(!is_array($d)||($d['version']??null)!==1||!is_int($d['fetched_at']??null)||$d['fetched_at']>$now+60||$now-$d['fetched_at']>GH_MONITOR_STALE
            ||!is_array($d['runs']??null)||!is_array($d['groups']??null)||count($d['runs'])>100) return null;
        // Cache is private; revalidate shape and restrict all output URLs to generated run links.
        foreach($d['runs'] as $r) if(!github_monitor_cached_run_valid($r)) return null;
        foreach(github_monitor_catalog() as $file=>$spec) {
            $g=$d['groups'][$file]??null;
            if(!is_array($g)||!is_bool($g['available']??null)) return null;
            foreach(['latest','confirmed'] as $field) if(($g[$field]??null)!==null&&(!github_monitor_cached_run_valid($g[$field])||$g[$field]['file']!==$file)) return null;
        }
        return $d;
    } catch(\Throwable $e) { return null; }
}
function github_monitor_cached_run_valid($r): bool {
    return is_array($r)&&is_int($r['id']??null)&&$r['id']>0&&is_int($r['attempt']??null)&&$r['attempt']>0
        &&($r['url']??null)==='https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/'.$r['id']
        &&(($r['head_sha']??null)===null||(is_string($r['head_sha'])&&preg_match('/^[a-f0-9]{40}$/D',$r['head_sha'])))
        &&github_monitor_time($r['created_at']??null)!==null
        &&isset($r['name'],$r['status'],$r['branch'],$r['event'],$r['file'],$r['type'])
        &&is_string($r['name'])&&is_string($r['status'])&&is_string($r['branch'])&&is_string($r['event'])&&is_string($r['file'])&&is_string($r['type'])
        &&(($r['duration']??null)===null||(is_int($r['duration'])&&$r['duration']>=0));
}
function github_monitor_cache_write(string $file,array $data): void {
    $dir=dirname($file);if(is_link($file)||is_link($dir)||!is_dir($dir)) return;
    $mask=umask(0077);try { $tmp=@tempnam($dir,'.github-monitor-'); } finally { umask($mask); }
    if($tmp===false) return;
    try {
        $json=json_encode($data,JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);
        if(dirname($tmp)===$dir&&strlen($json)<=1000000&&@chmod($tmp,0600)&&@file_put_contents($tmp,$json)===strlen($json)) @rename($tmp,$file);
    } finally { if(is_file($tmp)) @unlink($tmp); }
}
function github_monitor_snapshot(string $private,string $token,?callable $fetch=null,?int $now=null): array {
    $now??=time();$file=$private.'/github-monitor-cache.json';$lockPath=$private.'/github-monitor.lock';
    $cached=github_monitor_cache_read($file,$now);
    $unavailable=['connected'=>false,'runs'=>[],'groups'=>[],'fetched_at'=>null,'stale'=>false,'message'=>'GitHub monitoring unavailable.'];
    if($token==='') return array_replace($unavailable,['message'=>'Configure a read-only GitHub Actions token to enable monitoring.']);
    if($cached!==null&&$now-$cached['fetched_at']<GH_MONITOR_TTL) return ['connected'=>true,'stale'=>false,'message'=>null]+$cached;
    $fallback=static fn()=> $cached===null?$unavailable:['connected'=>false,'stale'=>true,'message'=>'GitHub currently unavailable; showing the last recorded snapshot.']+$cached;
    if(is_link($private)||is_link($lockPath)) return $fallback();
    $mask=umask(0077);try { $lock=@fopen($lockPath,'c'); } finally { umask($mask); }
    if(!$lock) return $fallback();
    try {
        if(!flock($lock,LOCK_EX|LOCK_NB)) return $fallback();
        $newer=github_monitor_cache_read($file,$now);
        if($newer!==null&&$now-$newer['fetched_at']<GH_MONITOR_TTL) return ['connected'=>true,'stale'=>false,'message'=>null]+$newer;
        try { $data=github_monitor_collect($token,$fetch); } catch(\Throwable $e) { $data=null; }
        if($data===null) { if ($fetch===null && function_exists(__NAMESPACE__.'\\technical_event')) technical_event('github_connection');return $fallback(); }
        $data=['version'=>1,'fetched_at'=>$now]+$data;
        github_monitor_cache_write($file,$data);
        return ['connected'=>true,'stale'=>false,'message'=>null]+$data;
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
function github_monitor_filters(array $q): array {
    $str=static fn($key,$max)=>is_string($q[$key]??null)?mb_substr(trim($q[$key]),0,$max):'';
    $date=static function($v) { if(!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v)) return '';$p=explode('-',$v);return checkdate((int)$p[1],(int)$p[2],(int)$p[0])?$v:''; };
    $size=filter_var($q['gh_size']??25,FILTER_VALIDATE_INT);
    $page=filter_var($q['gh_p']??1,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>1000]]);
    return ['gh_q'=>$str('gh_q',120),'gh_branch'=>$str('gh_branch',160),'gh_status'=>$str('gh_status',24),'gh_scope'=>$str('gh_scope',24),'gh_event'=>$str('gh_event',40),
        'gh_from'=>$date($str('gh_from',10)),'gh_to'=>$date($str('gh_to',10)),'gh_size'=>in_array($size,[25,50,100],true)?$size:25,'gh_p'=>$page?:1];
}
function github_monitor_matches(array $rows,array $f): array {
    return array_values(array_filter($rows,static function($r) use($f) {
        foreach(['gh_branch'=>'branch','gh_status'=>'status','gh_event'=>'event'] as $key=>$field) if($f[$key]!==''&&$f[$key]!==$r[$field]) return false;
        if($f['gh_scope']!==''&&$f['gh_scope']!==github_monitor_scope($r)) return false;
        $day=(new \DateTimeImmutable($r['created_at']))->setTimezone(new \DateTimeZone('Asia/Jerusalem'))->format('Y-m-d');
        if(($f['gh_from']!==''&&$day<$f['gh_from'])||($f['gh_to']!==''&&$day>$f['gh_to'])) return false;
        return $f['gh_q']===''||mb_stripos($r['name'].' '.$r['branch'].' '.$r['event'],$f['gh_q'])!==false;
    }));
}
function github_monitor_result_label(string $status): string { return ucfirst(str_replace('_',' ',$status)); }
function github_monitor_color(string $status): string {
    return match($status){'success'=>'healthy','failure','timed_out','startup_failure'=>'failed','queued','in_progress','waiting','pending','requested'=>'running','cancelled','stale','action_required'=>'warning',default=>'unknown'};
}
