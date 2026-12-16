<?php
declare(strict_types=1);

require_once __DIR__.'/../private/src/OverviewViews.php';
require_once __DIR__.'/../private/src/SeoIndexInspection.php';

use function ITH\Admin\{overview_range,overview_collect,overview_result,overview_attempt,overview_index_summary,role_allows};

function overview_check(bool $ok,string $message): void {
    if(!$ok){fwrite(STDERR,"FAIL: ".$message."\n");exit(1);}
}
$now=new DateTimeImmutable('2026-12-07T23:30:00Z');
$r=overview_range([],$now);
overview_check($r['preset']==='7'&&$r['from']==='2026-12-02'&&$r['to']==='2026-12-08'&&$r['prior_from']==='2026-11-25'&&$r['prior_to']==='2026-12-01','Israel-local calendar and adjacent equal period');
overview_check($r['start']==='2026-12-01 22:00:00'&&$r['end']==='2026-12-08 22:00:00','Half-open UTC interval');
foreach(['today'=>1,'7'=>7,'30'=>30,'90'=>90] as $preset=>$days)
    overview_check(overview_range(['period'=>(string)$preset],$now)['days']===$days,'Bounded preset '.$preset);
foreach([[],['7'],null,'-1','366','custom'] as $bad)
    overview_check(overview_range(['period'=>$bad],$now)['preset']==='7','Invalid preset safely defaults');
$dst=overview_range(['period'=>'today'],new DateTimeImmutable('2026-03-27T12:00:00Z'));
overview_check(strtotime($dst['end'].' UTC')-strtotime($dst['start'].' UTC')===23*3600,'DST day is 23 hours, not a fixed 24-hour interval');

$modules=['analytics','affiliate','inbox','consents','redirects','seo','content','pricing','jobs','backups','users','audit'];
foreach(['owner','admin','editor','viewer'] as $role) {
    $called=[];$readers=[];
    foreach($modules as $module) $readers[$module]=static function($user,$range,$clock)use(&$called,$module){
        $called[]=$module;
        if($module==='inbox') throw new RuntimeException('private fixture secret');
        return overview_result('available',['measured'=>0]);
    };
    $out=overview_collect(['role'=>$role],[],$now,$readers);
    $expected=array_values(array_filter($modules,static fn($m)=>role_allows($role,$m)));
    overview_check($called===$expected&&array_keys($out['sections'])===$expected,'Permission checked before collection: '.$role);
    overview_check($out['sections']['inbox']===overview_result('unknown'),'A failing source is isolated');
    foreach($out['sections'] as $key=>$section) if($key!=='inbox')
        overview_check($section===overview_result('available',['measured'=>0]),'Measured zero preserved: '.$key);
    overview_check(!str_contains(json_encode($out),'private fixture secret'),'No exception details exposed');
}
foreach([['role'=>'invalid'],['role'=>'owner','must_change_password'=>true]] as $user){
    $called=false;
    try {
        overview_collect($user,[],$now,['inbox'=>static function()use(&$called){$called=true;return overview_result('available');}]);
        overview_check(false,'Unauthorized collection rejected');
    } catch(RuntimeException $e) {overview_check(!$called,'No unauthorized read');}
}
overview_check(overview_attempt(static fn()=>throw new RuntimeException('secret'))===overview_result('unknown'),'Exception is not zero');
overview_check(overview_index_summary(null,['/'],$now->getTimestamp())===overview_result('unknown'),'Missing index snapshot is unknown');
$t=$now->getTimestamp();
$index=overview_index_summary(['rows'=>[
    '/'=>['checked_at'=>$t-60,'verdict'=>'PASS'],
    '/stale/'=>['checked_at'=>$t-172801,'verdict'=>'FAIL'],
    '/excluded/'=>['checked_at'=>$t-60,'verdict'=>'NEUTRAL'],
    '/error/'=>['checked_at'=>$t-60,'verdict'=>'FAIL'],
    '/removed/'=>['checked_at'=>$t-60,'verdict'=>'PASS'],
]],['/','/stale/','/excluded/','/error/','/unchecked/'],$t);
overview_check($index['state']==='partial'&&$index['data']===['indexed'=>1,'excluded'=>1,'error'=>1,'unknown'=>0,'unchecked'=>1,'stale'=>1],
    'Only current sitemap, fresh verified observations, missing and stale kept separate');
echo "PASS: Overview ranges, permission isolation, zero versus unknown, source failures and index freshness\n";


// A renderer fixture, without any DB, network or credentials.
$range=overview_range(['period'=>'7'],$now);
$dates=ITH\Admin\analytics_chart_dates($range['from'],$range['to']);
$previous=ITH\Admin\analytics_chart_dates($range['prior_from'],$range['prior_to']);
$daily=[];$old=[];
foreach($dates as $i=>$day) {
    $daily[$day]=['sessions'=>$i===0?'0':'20','screenPageViews'=>'30'];
    $old[$previous[$i]]=['sessions'=>'10','screenPageViews'=>'20'];
}
$report=['source'=>'ga4','label'=>'Google Analytics 4',
    'summary'=>['days'=>7,'data'=>6,'totals'=>['sessions'=>'100','screenPageViews'=>'180'],'daily'=>$daily],
    'previous'=>['daily'=>$old,'timezones'=>['Asia/Jerusalem'=>true],'collected'=>array_fill_keys($previous,$now->format('Y-m-d H:i:s'))],'settled_through'=>$dates[3],'comparison_as_of'=>$now->getTimestamp()];
$report['summary']['timezones']=['Asia/Jerusalem'=>true];$report['summary']['collected']=array_fill_keys($dates,$now->format('Y-m-d H:i:s'));
// Today's date and one other recent date are missing, but settled days are complete.
unset($report['summary']['daily'][$dates[5]],$report['summary']['daily'][$dates[6]]);
$report['summary']['data']=5;$report['summary']['totals']=['sessions'=>'80','screenPageViews'=>'150'];
$section=overview_result('partial',['comparison_eligible'=>true,'reports'=>[overview_result('partial',$report)+['source'=>'ga4']]]);
$delta=ITH\Admin\overview_settled_delta($section,$report,$range,'sessions');
overview_check($delta===['value'=>'+50.0%','days'=>4],'Only equal settled dates compared, measured zero included');
$gap=$report;unset($gap['summary']['daily'][$dates[1]]);
overview_check(ITH\Admin\overview_settled_delta($section,$gap,$range,'sessions')===null,'Missing settled date prevents percentage');
$gap=$report;unset($gap['previous']['daily'][$previous[1]]);
overview_check(ITH\Admin\overview_settled_delta($section,$gap,$range,'sessions')===null,'Missing prior date prevents percentage');
$gap=$report;foreach($previous as $day)$gap['previous']['daily'][$day]['sessions']='0';
overview_check(ITH\Admin\overview_settled_delta($section,$gap,$range,'sessions')===null,'No percent growth from zero denominator');
$clipped=$section;$clipped['data']['comparison_eligible']=false;
overview_check(ITH\Admin\overview_settled_delta($clipped,$report,$range,'sessions')===null,'Attribution cutoff prohibits full comparison');
$today=overview_range(['period'=>'today'],$now);
overview_check(ITH\Admin\overview_settled_delta($section,$report,$today,'sessions')===null,'Provisional today has no comparison');
$inbox=overview_result('available',['counts'=>['selected'=>0,'today'=>0,'total'=>0],'recent'=>[]]);
$affiliate=overview_result('not_configured');
ob_start();ITH\Admin\render_overview_performance(['range'=>$range,'sections'=>['analytics'=>$section,'affiliate'=>$affiliate,'inbox'=>$inbox]]);$html=ob_get_clean();
overview_check(str_contains($html,'period=7" aria-current="page"')&&str_contains($html,'period=90'),'Period presets and selected state');
overview_check(str_contains($html,'Sessions')&&str_contains($html,'Page views')&&str_contains($html,'Google clicks')&&str_contains($html,'TP paid profit'),'Owner business KPI labels');
overview_check(str_contains($html,'5/7 days with data')&&str_contains($html,'+50.0%')&&str_contains($html,'4 settled days'),'Coverage and settled comparison explicitly labeled');
overview_check(str_contains($html,'>0</strong>')&&str_contains($html,'>—</strong>')&&str_contains($html,'Not configured'),'Recorded zero and unavailable values differ');
overview_check(str_contains($html,'report-plot')&&str_contains($html,'from=2026-12-02&amp;to=2026-12-08'),'Chart and period-preserving destination');
ob_start();ITH\Admin\render_overview_performance(['range'=>$range,'sections'=>['inbox'=>$inbox]]);$viewer=ob_get_clean();
overview_check(str_contains($viewer,'Enquiries')&&!str_contains($viewer,'Google clicks')&&!str_contains($viewer,'TP paid profit')&&!str_contains($viewer,'report-plot'),'Restricted user renders only permitted performance cards');
$called=[];$readers=['inbox'=>static function()use(&$called){$called[]='inbox';return overview_result('available');},
    'seo'=>static function()use(&$called){$called[]='seo';return overview_result('available');}];
$limited=overview_collect(['role'=>'owner'],[],$now,$readers,['inbox']);
overview_check($called===['inbox']&&array_keys($limited['sections'])===['inbox'],'Unused modules are not loaded');
echo "PASS: Overview performance cards, settled comparisons, zero/missing data and restricted rendering\n";


// Stage 3: module summaries remain compact, scope-safe and independent of one another.
require_once __DIR__.'/../private/src/OverviewSummaries.php';
$at=$now->getTimestamp();
$links=ITH\Admin\overview_link_summary(['scanned_at'=>$at-60,'sources'=>['/'=>['/old/','/broken/','/pending/']],
    'targets'=>['/old/'=>['code'=>404,'checked_at'=>$at-172801],'/broken/'=>['code'=>410,'checked_at'=>$at-30],'/pending/'=>null]],['/'],$at);
overview_check($links['state']==='partial'&&$links['data']['states']['broken']===1&&$links['data']['states']['stale']===1&&$links['data']['states']['unchecked']===1,'SEO counts only current distinct target observations');
overview_check(ITH\Admin\overview_link_summary(null,['/'],$at)['state']==='unknown','Absent link scan is unknown');
overview_check(ITH\Admin\overview_link_summary(['scanned_at'=>$at-172801],['/'],$at)['state']==='unknown','Old graph is unknown');
$makeReport=static fn($source,$label,$totals,$currencies=[])=>overview_result('available',['source'=>$source,'label'=>$label,
    'summary'=>['data'=>7,'days'=>7,'totals'=>$totals,'currencies'=>$currencies]])+['source'=>$source];
$affiliate=overview_result('partial',['from'=>'2026-12-02','to'=>'2026-12-08','reports'=>[
    $makeReport('tp-stats','TP',['redirects_count'=>'12','paid_profit_usd_sum'=>'10.5','processing_profit_usd_sum'=>'2']),
    $makeReport('awin-performance','Awin · regional traffic (GB)',['clicks'=>'8']),
    $makeReport('awin-performance','Awin · regional traffic (US)',['clicks'=>'13']),
    $makeReport('awin-transactions','Awin',['approved_count'=>'2','pending_count'=>'1'],['EUR'=>['approved'=>'5.75','pending'=>'1.1'],'USD'=>['approved'=>'2.5','pending'=>'0']]),
    overview_result('unknown')+['source'=>'cj'],
]]);
$seo=overview_result('partial',['pages'=>100,'metadata'=>overview_result('partial',['missing'=>1,'noindex'=>0,'unread'=>2]),'links'=>$links,
    'index'=>overview_result('partial',['indexed'=>70,'excluded'=>5,'error'=>2,'unknown'=>3,'unchecked'=>10,'stale'=>10])]);
$content=overview_result('available',['pages'=>100,'published_this_month'=>4,'updated_this_month'=>5,'reviewed_this_month'=>6,'review_not_recorded'=>12,'review_bands'=>['recent'=>65,'approaching'=>18,'overdue'=>5,'unknown'=>12]]);
$consents=overview_result('available',['totals'=>['total'=>10,'classified'=>8,'unknown'=>2,'accept_all'=>4,'essential_only'=>3,'custom'=>1]]);
$inbox=overview_result('available',['counts'=>['selected'=>1,'today'=>0,'total'=>8],'recent'=>[['id'=>42,'subject'=>'<script>fixture</script>','received_at'=>'2026-12-07 08:00:00']]]);
ob_start();ITH\Admin\render_overview_summaries(['range'=>$range,'sections'=>compact('inbox','affiliate','seo','content','consents')]);$summary=ob_get_clean();
foreach(['overview-messages','overview-affiliate','overview-seo','overview-content','overview-consents','Messages today','Latest enquiries · all dates','Review overdue','Review approaching','Recently reviewed','Not recorded','Google indexing','Broken internal targets','Unclassified choices'] as $label)
    overview_check(str_contains($summary,$label),'Summary includes '.$label);
overview_check(str_contains($summary,'id=42')&&str_contains($summary,'&lt;script&gt;fixture&lt;/script&gt;')&&!str_contains($summary,'<script>fixture</script>'),'Recent messages link safely and escape subject');
overview_check(str_contains($summary,'Travelpayouts · website project')&&str_contains($summary,'Awin · publisher transactions')&&str_contains($summary,'regional traffic (GB)')&&str_contains($summary,'regional traffic (US)'),'Separate provider and regional scopes');
overview_check(str_contains($summary,'Approved commission · EUR')&&str_contains($summary,'Approved commission · USD')&&str_contains($summary,'5.75')&&str_contains($summary,'2.5'),'Currencies are not combined');
overview_check(str_contains($summary,'Internal link coverage incomplete.')&&str_contains($summary,'Metadata coverage incomplete.')&&str_contains($summary,'Index coverage incomplete.'),'Partial SEO coverage visible');
overview_check(str_contains($summary,'50.0%')&&str_contains($summary,'37.5%')&&str_contains($summary,'12.5%')&&str_contains($summary,'Rates use classified choices only.'),'Consent denominator excludes unclassified choices');
overview_check(str_contains($summary,'page=consents&amp;range=custom&amp;from=2026-12-02&amp;to=2026-12-08')&&str_contains($summary,'page=content&amp;date_type=reviewed&amp;age=unknown')&&str_contains($summary,'status=link_broken'),'Summary destinations preserve appropriate filters');
ob_start();ITH\Admin\render_overview_summaries(['range'=>$range,'sections'=>['inbox'=>$inbox,'consents'=>overview_result('unknown')]]);$limitedHtml=ob_get_clean();
overview_check(str_contains($limitedHtml,'Consent data unavailable.')&&!str_contains($limitedHtml,'overview-seo')&&!str_contains($limitedHtml,'overview-affiliate')&&!str_contains($limitedHtml,'overview-content'),'Restricted or unavailable summaries do not leak data');
$noIndex=$seo;unset($noIndex['data']['index']);
ob_start();ITH\Admin\render_overview_seo($noIndex);$noIndexHtml=ob_get_clean();
overview_check(!str_contains($noIndexHtml,'Google indexing'),'SEO without owner-only index access does not render that section');
$empty=overview_result('available',['totals'=>['total'=>0,'classified'=>0,'unknown'=>0,'accept_all'=>0,'essential_only'=>0,'custom'=>0]]);
ob_start();ITH\Admin\render_overview_consent($empty,$range);$emptyHtml=ob_get_clean();
overview_check(str_contains($emptyHtml,'No classified choices recorded.')&&!str_contains($emptyHtml,'overview-consent-bar')&&!str_contains($emptyHtml,'0.0%'),'No choices is not a measured consent rate');
echo "PASS: Overview module cards, independent currencies, SEO freshness, consent denominator and restricted rendering\n";


// Stage 4: only current, authorized evidence is actionable.
require_once __DIR__.'/../private/src/OverviewHealth.php';
$at=$now->getTimestamp();
$jobs=overview_result('partial',[
    'tasks'=>overview_result('available',[
        ['key'=>'fx-refresh','label'=>'Exchange rates','status'=>'healthy','last_success'=>$at-3600,'note'=>'Latest completion within cadence'],
        ['key'=>'seo-links','label'=>'Internal link scan','status'=>'failed','last_success'=>$at-90000,'note'=>'Latest run failed'],
        ['key'=>'retention','label'=>'Retention','status'=>'unknown','last_success'=>null,'note'=>'No recorded run'],
    ]),
    'providers'=>overview_result('available',[['label'=>'Awin · publisher','status'=>'warning','last_success'=>$at-90000,'note'=>'Latest run incomplete']]),
    'security'=>overview_result('unknown',['status'=>'unknown','at'=>null,'counts'=>null]),
    'deployments'=>overview_result('partial',['fresh'=>false,'deployments'=>[
        'deploy-hostinger-premium.yml'=>['available'=>true,'latest'=>['status'=>'failure','id'=>42,'attempt'=>1],'confirmed'=>null]
    ]]),
]);
$backups=overview_result('available',['count'=>2,'scheduled'=>$at-100000,'checks'=>['storage'=>['status'=>'healthy'],'integrity'=>['status'=>'healthy']]]);
$pricing=overview_result('available',['status'=>'healthy','counts'=>['published'=>5]]);
$model=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>compact('jobs','backups','pricing','seo','content','consents')]);
$labels=array_column($model['issues'],'label');
overview_check($labels[0]==='Internal link scan'&&in_array('Awin · publisher',$labels,true)&&in_array('Database backup requires review',$labels,true)&&!in_array('Content review backlog',$labels,true),'Operational failures and warnings first; content review stays in its own module');
overview_check(!in_array('Website deployment requires review',$labels,true)&&!in_array('Security audit findings require review',$labels,true),'Stale deployment failure and unknown security do not count as confirmed faults');
overview_check($model['unverified']>=2,'Unverified evidence remains distinct');
ob_start();ITH\Admin\render_overview_attention($model);ITH\Admin\render_overview_system_status($model);$healthHtml=ob_get_clean();
overview_check(str_contains($healthHtml,'Attention required')&&str_contains($healthHtml,'System status')&&str_contains($healthHtml,'page=jobs#scheduled-tasks')&&str_contains($healthHtml,'job-state-failed'),'Attention and status navigation');
$good=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['pricing'=>$pricing]]);
ob_start();ITH\Admin\render_overview_attention($good);$goodHtml=ob_get_clean();
overview_check($goodHtml==='','No attention panel when operational checks are healthy');
$unknown=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['pricing'=>overview_result('unknown')]]);
ob_start();ITH\Admin\render_overview_attention($unknown);$unknownHtml=ob_get_clean();
overview_check($unknownHtml==='','Unverified evidence alone never opens attention panel');
ob_start();ITH\Admin\render_overview_system_status($unknown);$unknownSystem=ob_get_clean();
overview_check(str_contains($unknownSystem,'1 status group unverified or not configured')&&str_contains($unknownSystem,'href="#overview-top"'),'Unverified status remains visible in System status with stable navigation');
$restricted=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['content'=>$content]]);
overview_check(array_column($restricted['rows'],'label')===['Content review'],'No unauthorized system rows');
$zero=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>[]]);
overview_check(!$zero['rows']&&!$zero['issues'],'Empty scope is not healthy');
$fixtureJobs=$jobs;
$fixtureJobs['data']['deployments']=overview_result('available',['fresh'=>true,'deployments'=>[
    'deploy-hostinger-premium.yml'=>['available'=>true,'latest'=>['status'=>'failure','id'=>42,'attempt'=>2],'confirmed'=>null],
    'admin-hostinger-deploy.yml'=>['available'=>true,'latest'=>['status'=>'success','id'=>43,'attempt'=>1],
        'confirmed'=>['status'=>'success','id'=>43,'attempt'=>1,'created_at'=>'2026-12-07T08:00:00Z']]
]]);
$fresh=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['jobs'=>$fixtureJobs]]);
$states=array_column($fresh['rows'],'status','label');
overview_check($states['Website deployment']==='failed'&&$states['Admin deployment']==='healthy','Only fresh and confirmed deployment evidence establishes current status');
$routineConsent=$consents;
$routineConsent['data']['health']=overview_result('available',['configuration'=>['status'=>'healthy'],'storage'=>['last'=>'2026-12-08 00:00:00','expired'=>true,'expired_rate'=>true]]);
$routine=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['consents'=>$routineConsent,'content'=>$content]]);
overview_check($routine['issues']===[],'Routine retention and content-review backlog do not trigger operational attention');
ob_start();ITH\Admin\render_overview_attention($routine);$routineTop=ob_get_clean();
overview_check($routineTop==='','Maintenance-only dashboard starts without attention panel');
ob_start();ITH\Admin\render_overview_consent($routineConsent,$range);$routineCookie=ob_get_clean();
overview_check(str_contains($routineCookie,'await retention cleanup')&&str_contains($routineCookie,'page=consents#consent-health'),'Routine cleanup is visible in Cookie consent');
$badConsent=$routineConsent;$badConsent['data']['health']['data']['configuration']=['status'=>'warning','note'=>'Browser and server policy versions differ'];
$badPolicy=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['consents'=>$badConsent]]);
overview_check(count($badPolicy['issues'])===1&&$badPolicy['issues'][0]['detail']==='Browser and server policy versions differ','Policy mismatch remains actionable even when expired rows exist');
$failedRetention=$jobs;$failedRetention['data']['tasks']=overview_result('available',[['key'=>'retention','label'=>'Retention','status'=>'failed','note'=>'Latest run failed']]);
$retentionFault=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['consents'=>$routineConsent,'jobs'=>$failedRetention]]);
overview_check(in_array('Retention',array_column($retentionFault['issues'],'label'),true),'Failed retention task remains actionable');
ob_start();ITH\Admin\render_overview_attention($model);$onlyAttention=ob_get_clean();
overview_check(!str_contains($onlyAttention,'unverified or not configured'),'Unverified status is not repeated inside attention');
echo "PASS: Overview actionable-only attention, consent maintenance, failed retention and unverified status\n";


// Stage 5: operational inventory and administration use only authorized scope.
$users=overview_result('available',['active'=>2,'total'=>3,'owners'=>1]);
$audit=overview_result('available',['recent'=>7,'signins'=>2,'failed'=>0,'total'=>100]);
$redirects=overview_result('available',['rules'=>67]);
ob_start();ITH\Admin\render_overview_administration(compact('users','audit','redirects'),$at);$adminHtml=ob_get_clean();
foreach(['Administration','Active accounts','Disabled accounts','Audit events (24h)','Sign-ins (24h)','Failed sign-ins recorded (24h)','301 redirects','page=users&amp;status=active','action=login_failed','page=redirects'] as $label)
    overview_check(str_contains($adminHtml,$label),'Administration includes '.$label);
ob_start();ITH\Admin\render_overview_administration(['redirects'=>$redirects],$at);$restrictedAdmin=ob_get_clean();
overview_check(str_contains($restrictedAdmin,'301 redirects')&&!str_contains($restrictedAdmin,'Active accounts')&&!str_contains($restrictedAdmin,'Audit events'),'Editor sees redirect totals only');
ob_start();ITH\Admin\render_overview_administration([],$at);$viewerAdmin=ob_get_clean();
overview_check($viewerAdmin==='','Viewer has no administration section');
ob_start();ITH\Admin\render_overview_administration(['users'=>overview_result('unknown')],$at);$unknownAdmin=ob_get_clean();
overview_check(str_contains($unknownAdmin,'>—</dd>')&&!str_contains($unknownAdmin,'>0</dd>'),'Unavailable accounts are not zero');
$backups['data']+=['bytes'=>2097152,'budget'=>10485760,'latest'=>$at-3600,'verified'=>$at-3500];
$fixtureJobs['data']['deployments']['data']['fetched_at']=$at-60;
$fixtureJobs['data']['deployments']['data']['fresh']=false;
$inventory=ITH\Admin\overview_health_model(['as_of'=>$at,'sections'=>['jobs'=>$fixtureJobs,'backups'=>$backups,'pricing'=>$pricing]]);
ob_start();ITH\Admin\render_overview_system_status($inventory);$inventoryHtml=ob_get_clean();
foreach(['Recognized database backups: 2','Latest database backup:','Last checksum match:','Storage used: 2.00 MiB / 10.00 MiB','Published fares: 5','Total routes: 5','backup_type=database','Confirmed run #43','actions/runs/43','Snapshot:'] as $label)
    overview_check(str_contains($inventoryHtml,$label),'Operational inventory includes '.$label);
overview_check(!str_contains($inventoryHtml,'actions/runs/42'),'Failed deployment is not linked as confirmed');
echo "PASS: Overview administration, local backup and fare inventory, confirmed deployment links\n";


// Stage 6: only rendered provider scopes are loaded, and all findings remain reachable.
$sources=[['ga4','1'],['gsc','sc-domain:example.com'],['bing','https://example.com/'],
    ['tp-stats','1'],['tp-finance','account'],['tp-payouts','account'],['awin-performance','1:GB'],['cj','1:1']];
overview_check(array_column(ITH\Admin\overview_report_sources($sources,'analytics'),0)===['ga4','gsc'],'Only displayed traffic sources loaded');
overview_check(array_column(ITH\Admin\overview_report_sources($sources,'affiliate'),0)===['tp-stats','awin-performance','cj'],'No unused account or payout queries');
$many=$model;$many['issues']=array_fill(0,8,['label'=>'Finding fixture','status'=>'warning','href'=>'/admin/?page=jobs','detail'=>'Current warning']);
ob_start();ITH\Admin\render_overview_attention($many);$moreHtml=ob_get_clean();
overview_check(substr_count($moreHtml,'Finding fixture')===8&&str_contains($moreHtml,'3 more findings'),'No findings hidden by truncation');
overview_check(str_contains($summary,'data-review-band="overdue"')&&str_contains($summary,'data-review-band="unknown"'),'Content review colors use MAIN indicator styles');
echo "PASS: Overview limited reporting scope, accessible findings and current Content review indicators\n";

$insightRange=['from'=>'2026-12-02','to'=>'2026-12-08'];
$oldSaved=['from'=>'2026-11-25','to'=>'2026-12-01','fallback'=>true,'period'=>['collected_at'=>'2026-12-05 00:00:00']];
$exactSaved=['from'=>$insightRange['from'],'to'=>$insightRange['to'],'fallback'=>false,'period'=>['status'=>'empty']];
overview_check(\ITH\Admin\overview_insight_anchor([$oldSaved,$exactSaved],$insightRange)===($insightRange+['fallback'=>false]),'Exact empty range takes precedence');
overview_check(\ITH\Admin\overview_insight_anchor([$oldSaved],$insightRange)['to']==='2026-12-01','Fallback range explicit');
overview_check(\ITH\Admin\overview_insight_ctr_change(['current'=>10,'previous'=>20,'days'=>4],['current'=>200,'previous'=>200,'days'=>4])==='-5.0 pp','CTR uses weighted impression denominator');
overview_check(\ITH\Admin\overview_insight_ctr_change(['current'=>10,'previous'=>20,'days'=>3],['current'=>200,'previous'=>200,'days'=>4])===null,'Do not mix periods');
ob_start();\ITH\Admin\render_overview_insights(['range'=>$range,'sections'=>['inbox'=>$inbox]]);overview_check(ob_get_clean()==='','No insights for users without Analytics');
$fake=\ITH\Admin\overview_result('partial',['insights'=>\ITH\Admin\overview_result('partial',['opportunity_range'=>$oldSaved,'opportunities'=>['high'=>0,'medium'=>0,'low'=>5],'content'=>$oldSaved,'groups'=>['travel-blog'=>100.0],'ai_sessions'=>null,'missing'=>['AI referral sessions']])]);
ob_start();\ITH\Admin\render_overview_insights(['range'=>$range,'sections'=>['analytics'=>$fake]]);$insightsHtml=ob_get_clean();
overview_check(str_contains($insightsHtml,'Performance Insights')&&str_contains($insightsHtml,'saved fallback range')&&str_contains($insightsHtml,'from=2026-11-25&amp;to=2026-12-01')&&str_contains($insightsHtml,'Data coverage'),'Fallback label, matching links and quality evidence');
echo "PASS: Overview insights permissions, exact/fallback periods, weighted CTR and data coverage\n";
