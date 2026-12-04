<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsDashboard.php';
function ov_check(bool $ok,string $message): void { if (!$ok) throw new \RuntimeException($message); }
$now=new \DateTimeImmutable('2026-12-04T12:00:00Z');
ov_check(analytics_overview_presets($now)['Yesterday']===['2026-12-03','2026-12-03'],'Yesterday');
ov_check(analytics_overview_compare('2026-11-01','2026-11-30','previous')===['2026-10-02','2026-10-31'],'Equal prior dates');
ov_check(analytics_overview_compare('2024-02-29','2024-03-02','year')===['2023-02-28','2023-03-02'],'Leap clamp');
ov_check(analytics_overview_options(['metric'=>'<script>','grain'=>[]])['metric']==='sessions','Filter whitelist');
ov_check(analytics_overview_delta('20','10')==='+100.0%'&&analytics_overview_delta('20','0')===null,'Zero denominator');
ov_check(analytics_overview_delta('60','55',true)==='+5.0 pp','Percentage points');
ov_check(analytics_period_key('123','2025-01-01','2025-01-31')==='123:2025-01-01','Period identity');
analytics_identity('ga4-period','123:2025-01-01','2025-01-31');
$dates=analytics_chart_dates('2026-11-29','2026-12-02');
$groups=analytics_overview_chart_groups($dates,'month');
ov_check(analytics_overview_bucket($groups,['2026-11-29'=>0,'2026-11-30'=>2,'2026-12-01'=>5])===['2026-11-29'=>2.0],'Missing bucket not zero');
ov_check(analytics_overview_bucket($groups,['2026-11-29'=>0,'2026-11-30'=>2],true)===['2026-11-29'=>1.0],'Daily users mean not sum');
$dates=analytics_chart_dates('2026-12-01','2026-12-08');
$values=array_fill_keys($dates,7);unset($values['2026-12-01']);
ov_check(analytics_overview_moving($dates,$values)===['2026-12-08'=>7.0],'Complete rolling window only');
$fixture=['version'=>1,'reports'=>[]];
foreach (analytics_ga4_detail_specs() as $name=>[$dim,$metrics,$limit]) {
    $fixture['reports'][$name]=['timezone'=>'Asia/Jerusalem','rowCount'=>0,'thresholded'=>false,'otherRow'=>false,'sampled'=>false,'rows'=>[]];
}
$fixture['reports']['overview']['rowCount']=1;
$fixture['reports']['overview']['rows']=[['dimension'=>null,'metrics'=>['sessions'=>'10','activeUsers'=>'8','screenPageViews'=>'20','newUsers'=>'5','engagedSessions'=>'6','userEngagementDuration'=>'80']]];
$reorder=static function(array $a) use (&$reorder): array { foreach ($a as &$v) if (is_array($v)) $v=$reorder($v);unset($v);if (!array_is_list($a)) ksort($a);return $a; };
ov_check(analytics_ga4_detail_metrics($reorder($fixture))===$fixture,'MySQL JSON key order independent');
$m=analytics_overview_period_metrics(['status'=>'data','metrics'=>$fixture]);
ov_check($m['viewsPerSession']==='2.00'&&$m['engagementRate']==='60.00'&&$m['engagementPerUser']==='10.0'&&!isset($m['generate_lead']),'Exact period derived metrics; missing events not zero');
echo "PASS: analytics overview dates, comparisons, exact period, JSON storage, grouped and rolling chart metrics\n";
