<?php
declare(strict_types=1);
namespace ITH\Admin;

use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

require_once __DIR__.'/Core.php';

/** Overview reads existing evidence; it never refreshes a provider or performs a scan over HTTP. */
function overview_range(array $query,DateTimeImmutable $now): array {
    $preset=$query['period']??'7';
    $days=['today'=>1,'7'=>7,'30'=>30,'90'=>90];
    if(!is_string($preset)||!isset($days[$preset])) $preset='7';
    $today=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->setTime(0,0);
    $start=$today->modify('-'.($days[$preset]-1).' days');
    $prior=$start->modify('-'.$days[$preset].' days');
    $utc=new DateTimeZone('UTC');
    $bound=static fn(DateTimeImmutable $d):string=>$d->setTimezone($utc)->format('Y-m-d H:i:s');
    return ['preset'=>$preset,'days'=>$days[$preset],'from'=>$start->format('Y-m-d'),'to'=>$today->format('Y-m-d'),
        'start'=>$bound($start),'end'=>$bound($today->modify('+1 day')),
        'prior_from'=>$prior->format('Y-m-d'),'prior_to'=>$start->modify('-1 day')->format('Y-m-d'),
        'prior_start'=>$bound($prior),'prior_end'=>$bound($start)];
}

/** A source failure must not masquerade as zero or reveal internal error details. */
function overview_result(string $state,array $data=[]): array {
    if(!in_array($state,['available','partial','unknown','not_configured','not_applicable'],true))
        throw new RuntimeException('Invalid Overview evidence state.');
    return ['state'=>$state,'data'=>$data];
}
function overview_attempt(callable $read): array {
    try { return $read(); }
    catch (\Throwable $e) { return overview_result('unknown'); }
}

/** The permission key is fixed in code, not supplied by the request. */
function overview_collect(array $user,array $query,?DateTimeImmutable $now=null,?array $readers=null,?array $modules=null): array {
    $role=(string)($user['role']??'');
    if(!role_allows($role,'dashboard')||!empty($user['must_change_password']))
        throw new RuntimeException('Overview access unavailable.');
    $now??=new DateTimeImmutable('now',new DateTimeZone('UTC'));
    $range=overview_range($query,$now);
    $readers??=overview_readers();
    $sections=[];
    foreach(['analytics','affiliate','inbox','consents','redirects','seo','content','pricing','jobs','backups','users','audit'] as $module) {
        if(!role_allows($role,$module)||($modules!==null&&!in_array($module,$modules,true))) continue;
        $sections[$module]=overview_attempt(static fn()=> $readers[$module]($user,$range,$now));
    }
    return ['range'=>$range,'as_of'=>$now->getTimestamp(),'sections'=>$sections];
}

function overview_readers(): array {
    return [
        'analytics'=>static function($u,$r,$n){
            $report=overview_reporting('analytics',$r,$n);
            require_once __DIR__.'/OverviewInsights.php';
            $report['data']['insights']=overview_attempt(static fn()=>overview_insights_collect($u,$r,$n));
            return $report;
        },
        'affiliate'=>static fn($u,$r,$n)=>overview_reporting('affiliate',$r,$n),
        'inbox'=>static fn($u,$r,$n)=>overview_messages($r,$n),
        'consents'=>static fn($u,$r,$n)=>overview_consents($r,$n),
        'redirects'=>static function(){
            require_once __DIR__.'/Redirects.php';
            return overview_result('available',['rules'=>count(redirect_inventory(redirect_read_root(redirect_webroot())))]);
        },
        'seo'=>static fn($u,$r,$n)=>overview_seo($u,$n),
        'content'=>static fn($u,$r,$n)=>overview_content($r,$n),
        'pricing'=>static function($u,$r,$n){
            require_once __DIR__.'/FareMonitor.php';
            $cache=overview_github_cache($n->getTimestamp());
            $s=fare_monitor_summary($cache??[],$n->getTimestamp());
            return overview_result($s['status']==='unknown'?'unknown':'available',['status'=>$s['status'],'counts'=>$s['counts']]);
        },
        'jobs'=>static fn($u,$r,$n)=>overview_jobs($u,$n),
        'backups'=>static function($u,$r,$n){
            require_once __DIR__.'/BackupHealth.php';
            $h=backup_health(dirname(__DIR__,2),config(),$n->getTimestamp());
            return overview_result($h['count']===null?'unknown':'available',$h);
        },
        'users'=>static function(){
            $r=query_one("SELECT COUNT(*) AS total, COALESCE(SUM(active=1),0) AS active,
                COALESCE(SUM(active=1 AND role='owner'),0) AS owners FROM admin_users WHERE deleted_at IS NULL");
            if($r===null) return overview_result('unknown');
            return overview_result('available',array_map('intval',$r));
        },
        'audit'=>static function($u){
            require_once __DIR__.'/AuditTrail.php';
            $r=audit_summary($u);
            return $r?overview_result('available',array_map('intval',$r)):overview_result('unknown');
        },
    ];
}

/** Date range is Israel calendar dates; individual reports retain their provider calendar and coverage. */
function overview_report_sources(array $sources,string $module): array {
    // No account balance, payout history or unrelated detail queries for cards that do not display them.
    $visible=$module==='analytics'?['ga4','gsc','gsc-ai']:['tp-stats','awin-performance','awin-transactions','cj'];
    return array_values(array_filter(analytics_dashboard_sources($sources,$module),static fn($pair)=>in_array($pair[0],$visible,true)));
}
function overview_reporting(string $module,array $range,DateTimeImmutable $now): array {
    require_once __DIR__.'/AnalyticsDashboard.php';
    $sources=analytics_schedule_config(dirname(__DIR__).'/analytics-schedule.json');
    $from=$range['from'];$to=$range['to'];
    if($module==='affiliate') {
        if($to<ANALYTICS_START) return overview_result('not_applicable');
        $from=max($from,ANALYTICS_START);
    }
    $allowed=overview_report_sources($sources,$module);
    if(!$allowed) return overview_result('not_configured');
    $reports=[];
    foreach($allowed as $pair) {
        // Keep each configured source separate, including multiple regional properties.
        $reports[]=overview_attempt(static function()use($pair,$from,$to,$range,$now,$module){
            $entry=analytics_dashboard_load(db(),[$pair],$from,$to,$now)[0];
            $summary=$entry['summary'];
            $prior=null;
            $settled=$now->setTimezone(analytics_zone($pair[0]))->setTime(0,0)->modify(in_array($pair[0],['gsc','gsc-ai'],true)?'-4 days':'-3 days')->format('Y-m-d');
            $priorAllowed=in_array($pair[0],['ga4','gsc','gsc-ai','tp-stats'],true)&&$range['from']<=$settled
                &&($module!=='affiliate'||$range['prior_from']>=ANALYTICS_START);
            if($priorAllowed) {
                $priorResult=overview_attempt(static function()use($pair,$range,$now){
                    $old=analytics_dashboard_load(db(),[$pair],$range['prior_from'],$range['prior_to'],$now)[0];
                    return overview_result('available',$old['summary']);
                });
                if($priorResult['state']==='available') $prior=$priorResult['data'];
            }
            $state=$summary['data']===0?'unknown':(($summary['data']<$range['days'])?'partial':'available');
            return overview_result($state,['source'=>$entry['source'],'label'=>$entry['label'],
                'summary'=>$summary,'previous'=>$prior,'last_success'=>$entry['last_success'],
                'settled_through'=>$settled,'comparison_as_of'=>$now->getTimestamp()]);
        })+['source'=>$pair[0]];
    }
    $states=array_column($reports,'state');
    $state=count(array_filter($states,static fn($s)=>$s==='available'))===count($reports)?'available':
        (array_intersect($states,['available','partial'])?'partial':'unknown');
    return overview_result($state,['from'=>$from,'to'=>$to,'reports'=>$reports,
        'comparison_eligible'=>$from===$range['from']&&($module!=='affiliate'||$range['prior_from']>=ANALYTICS_START),
        'recent_period_provisional'=>$to>=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->modify('-2 days')->format('Y-m-d')]);
}

function overview_messages(array $range,DateTimeImmutable $now): array {
    $today=overview_range(['period'=>'today'],$now);
    $count=static function(string $start,string $end): int {
        $r=query_one('SELECT COUNT(*) AS n FROM admin_enquiries WHERE received_at>=? AND received_at<?',[$start,$end]);
        if($r===null) throw new RuntimeException('Message count unavailable.');
        return (int)$r['n'];
    };
    $r=['total'=>query_count('admin_enquiries'),'today'=>$count($today['start'],$today['end']),
        'selected'=>$range['preset']==='today'?$count($today['start'],$today['end']):$count($range['start'],$range['end'])];
    // Compare completed Israel calendar days only, with the same number of days in the prior period.
    $comparison=null;
    if($range['days']>1){
        $local=new DateTimeZone('Asia/Jerusalem');$utc=new DateTimeZone('UTC');
        $oldEnd=(new DateTimeImmutable($range['prior_from'],$local))->modify('+'.($range['days']-1).' days')->setTimezone($utc)->format('Y-m-d H:i:s');
        $a=$count($range['start'],$today['start']);$b=$count($range['prior_start'],$oldEnd);
        $d=analytics_overview_delta((string)$a,(string)$b);
        if($d!==null)$comparison=['value'=>$d,'days'=>$range['days']-1,'current'=>$a,'previous'=>$b];
    }
    $recent=query_all('SELECT id,subject,kind,received_at FROM admin_enquiries ORDER BY received_at DESC,id DESC LIMIT 5');
    return overview_result('available',['counts'=>array_map('intval',$r),'recent'=>$recent,'comparison'=>$comparison]);
}

/** Same classified-choice denominator and UTC bounds as ConsentDashboard, without daily charts or prior-period queries. */
function overview_consent_totals(\PDO $pdo,array $range): array {
    require_once __DIR__.'/ConsentDashboard.php';
    $cols="COUNT(*) AS total, COALESCE(SUM(consent_action IS NOT NULL),0) AS classified,
        COALESCE(SUM(consent_action IS NULL),0) AS unknown";
    foreach(CONSENT_ACTIONS as $key=>$label)$cols.=",COALESCE(SUM(consent_action='$key'),0) AS ".$key;
    $q=$pdo->prepare('SELECT '.$cols.' FROM admin_consent_events WHERE recorded_at>=? AND recorded_at<?');
    $q->execute([$range['start'],$range['end']]);
    $row=$q->fetch(\PDO::FETCH_ASSOC);
    if($row===false)throw new RuntimeException('Consent totals unavailable.');
    return array_map('intval',$row);
}
function overview_consents(array $range,DateTimeImmutable $now): array {
    require_once __DIR__.'/ConsentDashboard.php';
    require_once __DIR__.'/ConsentHealth.php';
    $r=consent_dashboard_range(['from'=>$range['from'],'to'=>$range['to']],$now);
    $totals=overview_consent_totals(db(),$r);
    $health=overview_attempt(static function()use($now){
        $build=consent_health_build(dirname(__DIR__),$now->getTimestamp());
        $collection=consent_health_collection(consent_recording_enabled(config()),$build);
        $storage=consent_health_storage(db());
        return overview_result('available',['configuration'=>$collection,'storage'=>$storage]);
    });
    return overview_result($health['state']==='unknown'?'partial':'available',
        ['totals'=>$totals,
        'health'=>$health]);
}

function overview_index_summary(?array $cache,array $paths,int $now): array {
    if($cache===null) return overview_result('unknown');
    $counts=array_fill_keys(['indexed','excluded','error','unknown','unchecked','stale'],0);
    foreach($paths as $path) {
        $r=$cache['rows'][$path]??null;
        if($r!==null&&$r['checked_at']<$now-172800) $counts['stale']++;
        else $counts[seo_index_status($r)]++;
    }
    return overview_result(($counts['unknown']||$counts['unchecked']||$counts['stale'])?'partial':'available',$counts);
}

/** Count distinct internal targets only; old probe results do not establish current health. */
function overview_link_summary(?array $snapshot,array $paths,int $now): array {
    require_once __DIR__.'/SeoInternalLinks.php';
    if($snapshot===null||$snapshot['scanned_at']<$now-172800) return overview_result('unknown');
    $states=array_fill_keys(['available','broken','redirect','unverified','unchecked','stale'],0);
    foreach($snapshot['targets'] as $result) {
        if($result!==null&&$result['checked_at']<$now-172800) $states['stale']++;
        else $states[seo_link_state($result)]++;
    }
    $complete=count($snapshot['sources'])===count($paths)&&!array_diff($paths,array_keys($snapshot['sources']));
    return overview_result($complete&&!$states['unchecked']&&!$states['unverified']&&!$states['stale']?'available':'partial',
        ['scanned_at'=>$snapshot['scanned_at'],'pages_scanned'=>count($snapshot['sources']),'targets'=>count($snapshot['targets']),'states'=>$states]);
}

function overview_seo(array $user,DateTimeImmutable $now): array {
    require_once __DIR__.'/SeoInventory.php';
    require_once __DIR__.'/SeoPublish.php';
    require_once __DIR__.'/SeoSearchConsole.php';
    require_once __DIR__.'/SeoIndexInspection.php';
    require_once __DIR__.'/SeoInternalLinks.php';
    $root=seo_webroot();$private=dirname(__DIR__);
    $paths=seo_sitemap_paths($root);$stamp=$now->getTimestamp();
    $metadata=overview_attempt(static function()use($root,$paths){
        $c=seo_inventory_counts(seo_inventory($root,$paths));
        return overview_result($c['unread']?'partial':'available',$c);
    });
    $links=overview_attempt(static function()use($private,$paths,$stamp){
        $commit=seo_published_commit($private);
        if($commit===null) return overview_result('unknown');
        $s=seo_link_cache_read($private,$paths,$commit);
        if($s===null||$s['scanned_at']<$stamp-172800) return overview_result('unknown');
        return overview_link_summary($s,$paths,$stamp);
    });
    $data=['pages'=>count($paths),'metadata'=>$metadata,'links'=>$links];
    if(seo_gsc_allowed($user)) $data['index']=overview_attempt(static function()use($private,$paths,$stamp){
        if(seo_gsc_property($private)===null) return overview_result('not_configured');
        return overview_index_summary(seo_index_cache_read($private),$paths,$stamp);
    });
    return overview_result($metadata['state']==='available'&&$links['state']==='available'&&
        (!isset($data['index'])||$data['index']['state']==='available')?'available':'partial',$data);
}

function overview_content(array $range,DateTimeImmutable $now): array {
    require_once __DIR__.'/ContentViews.php';
    $rows=content_load_rows(dirname(__DIR__),seo_webroot());
    $month=$now->setTimezone(new DateTimeZone('Asia/Jerusalem'))->format('Y-m-01');
    $bands=content_review_counts($rows,content_filters([],seo_categories(array_column($rows,'path'))));
    $counts=['pages'=>count($rows),'published_this_month'=>0,'updated_this_month'=>0,'reviewed_this_month'=>0,'review_not_recorded'=>$bands['unknown'],'review_bands'=>$bands];
    foreach($rows as $r) {
        foreach(['published','updated','reviewed'] as $key)
            if($r[$key]!==null&&$r[$key]>=$month&&$r[$key]<=$range['to']) $counts[$key.'_this_month']++;
    }
    return overview_result('available',$counts);
}

/** Only a validated existing cache; never invoke github_recent_runs or the network refresh path. */
function overview_github_cache(int $now): ?array {
    require_once __DIR__.'/GithubMonitor.php';
    $s=github_monitor_cache_read(dirname(__DIR__).'/github-monitor-cache.json',$now);
    if($s===null) return null;
    return ['connected'=>true,'stale'=>$now-$s['fetched_at']>=GH_MONITOR_TTL]+$s;
}

function overview_jobs(array $user,DateTimeImmutable $now): array {
    require_once __DIR__.'/JobMonitor.php';
    require_once __DIR__.'/SecurityAuditState.php';
    $stamp=$now->getTimestamp();
    $tasks=overview_attempt(static fn()=>overview_result('available',array_map(static fn($r)=>[
        'key'=>$r['key'],'label'=>$r['label'],'status'=>$r['status'],'last_success'=>$r['last_success'],'note'=>$r['note']
    ],job_local_status($stamp))));
    $security=overview_attempt(static function()use($stamp){
        $s=security_current(dirname(__DIR__),$stamp);
        return overview_result(match($s['status']){'unknown'=>'unknown','not_configured'=>'not_configured',default=>'available'},['status'=>$s['status'],'at'=>$s['report']['at']??null,
            'counts'=>$s['status']==='unknown'?null:($s['report']['counts']??null)]);
    });
    $deployments=overview_attempt(static function()use($stamp){
        $s=overview_github_cache($stamp);
        if($s===null) return overview_result('unknown');
        $items=[];
        foreach(['deploy-hostinger-premium.yml','admin-hostinger-deploy.yml'] as $key) {
            $g=$s['groups'][$key]??null;
            $latest=$g['latest']??null;$confirmed=$g['confirmed']??null;
            $items[$key]=['available'=>($g['available']??false)===true,
                'latest'=>$latest&&github_monitor_scope($latest)==='deployment'?$latest:null,
                'confirmed'=>$confirmed&&github_monitor_scope($confirmed)==='deployment'?$confirmed:null];
        }
        $complete=count(array_filter($items,static fn($g)=>$g['available']&&$g['confirmed']!==null))===count($items);
        return overview_result($s['stale']||!$complete?'partial':'available',['fetched_at'=>$s['fetched_at'],'fresh'=>!$s['stale'],'deployments'=>$items]);
    });
    $data=['tasks'=>$tasks,'security'=>$security,'deployments'=>$deployments];
    // Provider reporting in Automation & Logs is also owner-only.
    if(($user['role']??null)==='owner') $data['providers']=overview_attempt(static function()use($stamp){
        $p=job_provider_status($stamp,dirname(__DIR__));
        return overview_result(match($p['state']){'available'=>'available','not_configured'=>'not_configured',default=>'unknown'},
            array_map(static fn($r)=>['label'=>$r['label'],'status'=>$r['status'],'last_success'=>$r['last_success'],'note'=>$r['note']],$p['rows']));
    });
    return overview_result(count(array_filter($data,static fn($r)=>$r['state']!=='available'))?'partial':'available',$data);
}
