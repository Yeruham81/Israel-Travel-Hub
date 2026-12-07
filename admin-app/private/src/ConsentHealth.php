<?php
declare(strict_types=1);
namespace ITH\Admin;

use PDO;

require_once __DIR__.'/ConsentLedger.php';
require_once __DIR__.'/JobMonitor.php';
require_once __DIR__.'/TechnicalLog.php';
require_once __DIR__.'/GithubMonitor.php';

function consent_health_private_read(string $file,int $max): ?string {
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,$max+1);
    return is_string($raw)&&strlen($raw)<=$max?$raw:null;
}

/** Build metadata is origin evidence, not a claim about browser/CDN delivery. */
function consent_health_build(string $private,int $now): ?array {
    $commit=trim(consent_health_private_read($private.'/seo-published-commit',100)??'');
    if (!preg_match('/^[a-f0-9]{40}$/D',$commit)) return null;
    $raw=consent_health_private_read($private.'/consent-build-snapshot.json',2048);
    if ($raw===null) return null;
    try {$d=json_decode($raw,true,8,JSON_THROW_ON_ERROR);} catch (\Throwable $e) {return null;}
    if (!is_array($d)||($d['commit']??null)!==$commit||!is_bool($d['enabled']??null)
        ||!is_string($d['policy']??null)||!preg_match('/^[a-zA-Z0-9_.-]{1,32}$/D',$d['policy'])
        ||!is_int($d['recorded_at']??null)||$d['recorded_at']<1||$d['recorded_at']>$now+60
        ||trim(consent_health_private_read($private.'/seo-published-commit',100)??'')!==$commit) return null;
    return ['commit'=>$commit,'enabled'=>$d['enabled'],'policy'=>$d['policy'],'recorded_at'=>$d['recorded_at']];
}

function consent_health_collection(bool $server,?array $build): array {
    if (!$server) return ['status'=>'not_configured','note'=>'Server collection disabled'];
    if ($build===null) return ['status'=>'unknown','note'=>'Deployed browser configuration not verified'];
    if ($build['policy']!==CONSENT_POLICY_VERSION) return ['status'=>'warning','note'=>'Browser and server policy versions differ'];
    if (!$build['enabled']) return ['status'=>'not_configured','note'=>'Browser reporting disabled in deployed build'];
    return ['status'=>'healthy','note'=>'Both configuration flags enabled; delivery is separate'];
}

function consent_health_storage(PDO $pdo): array {
    // Read-only check for every field required by the writer, including the abuse table.
    $pdo->query('SELECT event_id,policy_version,analytics,external_content,marketing,advertising,consent_action,event_type,revoked_mask,source_path,recorded_at FROM admin_consent_events LIMIT 0');
    $pdo->query('SELECT source_hash,recorded_at FROM admin_consent_rate_limits LIMIT 0');
    $last=$pdo->query('SELECT MAX(recorded_at) FROM admin_consent_events')->fetchColumn();
    $expired=(bool)$pdo->query('SELECT EXISTS(SELECT 1 FROM admin_consent_events WHERE recorded_at < NOW()-INTERVAL 365 DAY)')->fetchColumn();
    $expiredRate=(bool)$pdo->query('SELECT EXISTS(SELECT 1 FROM admin_consent_rate_limits WHERE recorded_at < NOW()-INTERVAL 1 DAY)')->fetchColumn();
    return ['last'=>$last?:null,'expired'=>$expired,'expired_rate'=>$expiredRate];
}

function consent_health_retention(PDO $pdo,int $now): array {
    $q=$pdo->query("SELECT status,details,observed_at FROM admin_job_events WHERE job_name='retention' ORDER BY observed_at DESC,id DESC LIMIT 100");
    $last=null;$success=null;
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $d=job_decode($r);
        if (!$d||$d['mode']!=='scheduled') continue;
        $last??=$d;
        if ($d['outcome']==='success') {$success=$d;break;}
    }
    return ['last'=>$last,'success'=>$success]+job_health($last,$success['finished']??null,job_catalog()['retention'],$now);
}

function consent_health_incidents(string $private,int $now): array {
    $report=technical_file_rows($private,'viewer',$now,30);
    $count=0;$last=null;
    foreach ($report['rows'] as $r) {
        if ($r['code']!=='consent_storage') continue;
        $count+=$r['count'];$last=max($last??0,$r['last']);
    }
    return ['count'=>$count,'last'=>$last,'partial'=>$report['unreadable']>0];
}

/** Only a matching, non-PR run can verify the deployed source revision. */
function consent_health_audit(?array $build,?array $cache): array {
    if (!$build||!$cache) return ['status'=>'unknown','note'=>'No matching browser audit evidence','run'=>null];
    $runs=array_filter($cache['runs'],static fn($r)=>$r['name']==='Cookie consent browser audit'&&$r['head_sha']===$build['commit']&&$r['branch']==='main'&&!in_array($r['event'],['pull_request','pull_request_target'],true));
    usort($runs,static fn($a,$b)=>[$b['id'],$b['attempt']]<=>[$a['id'],$a['attempt']]);
    $run=$runs[0]??null;
    if (!$run) return ['status'=>'unknown','note'=>'No matching MAIN browser audit in cached history','run'=>null];
    $status=match($run['status']){'success'=>'healthy','failure','timed_out','startup_failure'=>'failed','in_progress','queued','pending'=>'running',default=>'unknown'};
    return ['status'=>$status,'note'=>'Source revision browser audit · '.github_monitor_result_label($run['status']),'run'=>$run];
}

/** No POST, cookies, redirects, test receipts, user-selected URLs or credentials. */
function consent_health_probe(): array {
    if (!function_exists('curl_init')) return ['status'=>'unknown','note'=>'HTTP probe unavailable'];
    $ch=curl_init('https://www.israel-taxi.com/admin/consent.php');
    if ($ch===false) return ['status'=>'unknown','note'=>'HTTP probe unavailable'];
    $body='';$headers=[];
    try {
        curl_setopt_array($ch,[CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>6,CURLOPT_FOLLOWLOCATION=>false,
            CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_HTTPHEADER=>['Accept: application/json'],
            CURLOPT_WRITEFUNCTION=>static function($ch,string $part) use (&$body):int {if(strlen($body)+strlen($part)>2048)return 0;$body.=$part;return strlen($part);},
            CURLOPT_HEADERFUNCTION=>static function($ch,string $line) use (&$headers):int {
                if (str_starts_with($line,'HTTP/')) $headers=[];
                elseif (str_contains($line,':')) {[$name,$value]=explode(':',$line,2);$headers[strtolower(trim($name))][]=trim($value);}
                return strlen($line);
            }]);
        $ok=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_HTTP_CODE);
        $valid=$ok!==false&&$status===405&&json_decode($body,true)===['accepted'=>false]
            &&str_contains(strtolower(implode(',',$headers['cache-control']??[])),'no-store')
            &&str_contains(strtolower(implode(',',$headers['content-type']??[])),'application/json')
            &&strtoupper(trim(implode(',',$headers['allow']??[])))==='POST'&&!isset($headers['set-cookie']);
        return ['status'=>$valid?'healthy':'warning','note'=>($valid?'GET rejected correctly; no receipt written':'Expected 405 JSON, no-store and no cookies not confirmed').' · HTTP '.$status.' · '.israel_time(gmdate('Y-m-d H:i:s'))];
    } catch (\Throwable $e) {return ['status'=>'warning','note'=>'HTTP probe failed'];}
    finally {curl_close($ch);}
}

function render_consent_health(array $user,array $query): void {
    require_permission($user,'consents');
    $now=time();$private=dirname(__DIR__);
    $build=consent_health_build($private,$now);
    $server=consent_recording_enabled(config());
    $collection=consent_health_collection($server,$build);
    $storage=null;$retention=null;
    try {$storage=consent_health_storage(db());} catch (\Throwable $e) {}
    try {$retention=consent_health_retention(db(),$now);} catch (\Throwable $e) {}
    $incidents=consent_health_incidents($private,$now);
    $audit=consent_health_audit($build,github_monitor_cache_read($private.'/github-monitor-cache.json',$now));
    $probe=($query['consent_probe']??null)==='1'&&in_array($user['role'],['owner','admin'],true)?consent_health_probe():['status'=>'unknown','note'=>'Not checked in this view'];
    $rows=[
        ['Collection configuration',$collection['status'],$collection['note']],
        ['Browser build',$build===null?'unknown':($build['enabled']?'healthy':'not_configured'),$build===null?'No matching deployed build metadata':($build['enabled']?'Enabled':'Disabled').' · '.substr($build['commit'],0,7).' · '.job_time($build['recorded_at'])],
        ['Server recording',$server?'healthy':'not_configured',$server?'Enabled in private configuration':'Disabled in private configuration'],
        ['Recording endpoint',$probe['status'],$probe['note']],
        ['Database schema',$storage===null?'failed':'healthy',$storage===null?'Required tables or columns unavailable':'Read-only schema check passed; not a write test'],
        ['Last recorded consent',$storage&&$storage['last']?'healthy':'unknown',$storage?israel_time($storage['last']):'Unavailable'],
        ['Storage errors (30 UTC calendar days)',$incidents['count']?'warning':'unknown',number_format($incidents['count']).' recorded · last: '.job_time($incidents['last']).($incidents['partial']?' · journal partly unreadable':' · best-effort journal')],
        ['Retention task',$retention['status']??'unknown',($retention['note']??'Task history unavailable').' · last success: '.job_time($retention['success']['finished']??null)],
        ['Expired records',$storage===null?'unknown':($storage['expired']||$storage['expired_rate']?'warning':'healthy'),$storage===null?'Unavailable':($storage['expired']||$storage['expired_rate']?'Expired consent receipts or rate-limit hashes remain':'No expired receipts or rate-limit hashes found at check time')],
        ['Consent regression tests',$audit['status'],$audit['note']],
    ];
        $attention=count(array_filter($rows,static fn($row)=>in_array($row[1],['failed','warning'],true)));
    $unknown=count(array_filter($rows,static fn($row)=>in_array($row[1],['unknown','not_configured'],true)));
    ?><details class="panel job-fold" id="consent-health" <?=($query['consent_probe']??null)==='1'?'open':''?>><summary><h2>Integration status</h2><span class="job-fold-meta"><?=count($rows)?> checks<?php if($attention): ?> · <span class="job-state-warning"><?=$attention?> need attention</span><?php endif; ?><?php if($unknown): ?> · <?=$unknown?> unknown / disabled<?php endif; ?></span></summary><div class="job-fold-body"><div class="panel-heading"><span></span>
    <?php if (in_array($user['role'],['owner','admin'],true)): ?><a class="small-muted" href="<?=escape('/admin/?'.http_build_query(array_replace(array_intersect_key($query,array_flip(['range','from','to','choice','event_type','category','decision','policy','q','sort','size','p'])),['page'=>'consents','consent_probe'=>'1']),'','&',PHP_QUERY_RFC3986).'#consent-health')?>">Check public endpoint</a><?php endif; ?></div>
    <p class="small-muted">Public endpoint check: HTTP only.</p>
    <div class="table-scroll"><table class="job-health-table"><thead><tr><th>Check</th><th>Status</th><th>Evidence</th></tr></thead><tbody>
    <?php foreach ($rows as [$label,$status,$note]): ?><tr><td><?=escape($label)?></td><td><span class="job-state job-state-<?=escape($status)?>"><?=escape(job_status_label($status))?></span></td><td><?=escape($note)?><?php if ($label==='Consent regression tests'&&$audit['run']): ?> · <a href="<?=escape($audit['run']['url'])?>" target="_blank" rel="noopener noreferrer">Run</a><?php endif; ?></td></tr><?php endforeach; ?>
    </tbody></table></div>
    
    <p><a href="/admin/?page=jobs">Automation &amp; logs</a> · <a href="/admin/?page=jobs&amp;jobs_open=technical-logs&amp;tl_q=Cookie%20consent#technical-logs">Consent technical incidents</a></p></div></details>
    <details class="panel job-fold" id="consent-policy"><summary><h2>Consent policy &amp; service categories</h2></summary><div class="job-fold-body">
    <dl class="analytics-metrics"><div><dt>Server receipt policy version</dt><dd><?=escape(CONSENT_POLICY_VERSION)?></dd></div>
    <div><dt>Browser receipt policy version</dt><dd><?=escape($build['policy']??'Not verified')?></dd></div>
    <div><dt>Browser preference schema (current code)</dt><dd>2</dd></div><div><dt>Browser preference lifetime (current code)</dt><dd>180 days</dd></div>
    <div><dt>Consent receipt retention</dt><dd>365 days</dd></div><div><dt>Rate-limit hash retention</dt><dd>1 day</dd></div></dl>
    <p class="small-muted">Optional categories default to denied.</p>
    <div class="table-scroll"><table><thead><tr><th>Category</th><th>Services / purpose</th><th>Configured rule</th></tr></thead><tbody>
    <tr><td>Essential</td><td>Security, forms, currency cache, saved preferences</td><td>Always available</td></tr>
    <tr><td>Analytics</td><td>Google Analytics 4 and local interaction records</td><td>Requires Analytics consent</td></tr>
    <tr><td>External content</td><td>Google Maps, MapLibre and external map services</td><td>Requires External content consent</td></tr>
    <tr><td>Booking widgets</td><td>Travelpayouts booking widgets</td><td>Requires Booking widgets consent</td></tr>
    <tr><td>Advertising</td><td>Future advertising integration</td><td>Inactive in current source; Google ad signals denied</td></tr>
    </tbody></table></div>
    <p><a href="/privacy-policy/" target="_blank" rel="noopener">Privacy policy</a> · <a href="/privacy-policy/#analytics-advertising" target="_blank" rel="noopener">Optional services disclosure</a></p></div></details><?php
}
