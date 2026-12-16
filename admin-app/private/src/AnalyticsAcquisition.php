<?php
declare(strict_types=1);
namespace ITH\Admin;
use PDO;
use DateTimeImmutable;

function analytics_acquisition_specs(): array {
    $m=['sessions','screenPageViews','engagedSessions'];
    return [
        'sources'=>['sessionSourceMedium',$m,250],
        'campaigns'=>['sessionCampaignName',$m,200],
        'languages'=>['languageCode',$m,150],
        'returning'=>['newVsReturning',$m,10],
    ];
}
// Arbitrary UTM labels may contain personal information. Store recognizable
// referral hosts, conventional source/medium names and explicitly approved
// campaign labels only. No raw unrecognized labels are written to storage.
function analytics_acquisition_approved_campaigns(): array {
    $path=dirname(__DIR__).'/ga4-acquisition-labels.json';
    if (!is_file($path)||is_link($path)) return [];
    $raw=@file_get_contents($path,false,null,0,8193);
    if (!is_string($raw)||strlen($raw)>8192) return [];
    try { $v=json_decode($raw,true,8,JSON_THROW_ON_ERROR); } catch (\Throwable $e) { return []; }
    if (!is_array($v)||!array_is_list($v)||count($v)>100) return [];
    return array_values(array_filter($v,static fn($s)=>is_string($s)&&preg_match('/^[A-Za-z][A-Za-z0-9 _-]{0,79}$/D',$s)));
}
function analytics_acquisition_label(string $name,string $value,array $approved=[]): ?string {
    if (in_array($value,['(not set)','(other)','(direct)','(none)','(organic)','(referral)'],true)) return $value;
    if ($name==='campaigns') return in_array($value,$approved,true)?$value:null;
    if ($name==='languages') return preg_match('/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8}){0,3}$/D',$value)?$value:null;
    if ($name==='returning') return in_array($value,['new','returning'],true)?$value:null;
    if ($name==='sources') {
        $parts=explode(' / ',$value);
        if (count($parts)!==2) return null;
        [$source,$medium]=$parts;
        $known=['google','bing','yahoo','duckduckgo','baidu','yandex','facebook','instagram','linkedin','youtube','tiktok','chatgpt','perplexity','claude','gemini','copilot','newsletter','(direct)','(not set)','(other)'];
        $host=preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/D',$source)&&!preg_match('/[0-9]{6,}/',$source);
        $media=['organic','referral','(none)','(not set)','cpc','ppc','paid','email','social','organic_social','paid_social','display','affiliate','ai','link'];
        return (in_array($source,$known,true)||$host)&&in_array($medium,$media,true)?$value:null;
    }
    return null;
}
function analytics_acquisition_report(string $property,string $from,string $to,string $token,callable $http,?array $approved=null): array {
    $specs=analytics_acquisition_specs();
    $requests=analytics_ga4_detail_requests($property,$from,$to,$specs);
    foreach ($requests as &$r) $r['orderBys']=[['metric'=>['metricName'=>'sessions'],'desc'=>true],['dimension'=>['dimensionName'=>$r['dimensions'][0]['name']]]];
    unset($r);
    $response=$http('https://analyticsdata.googleapis.com/v1beta/properties/'.$property.':batchRunReports',
        ['Content-Type: application/json','Authorization: Bearer '.$token],json_encode(['requests'=>$requests],JSON_THROW_ON_ERROR));
    $result=analytics_ga4_detail_parse($response,$specs);
    if ($result['metrics']===null) return $result;
    $approved??=analytics_acquisition_approved_campaigns();
    foreach ($result['metrics']['reports'] as $name=>&$report) {
        $n=0;
        foreach ($report['rows'] as &$row) if (analytics_acquisition_label($name,$row['dimension'],$approved)===null) {
            $row['dimension']='(withheld '.(++$n).')';
        }
        unset($row);
    }
    unset($report);
    $result['metrics']=analytics_acquisition_metrics($result['metrics'],$approved);
    return $result;
}
function analytics_acquisition_metrics(array $payload,?array $approved=null): array {
    $payload=analytics_ga4_detail_metrics($payload,analytics_acquisition_specs());
    $approved??=analytics_acquisition_approved_campaigns();
    // Recheck on storage/read; removing an approval hides previously stored labels.
    foreach ($payload['reports'] as $name=>&$report) {
        $used=array_fill_keys(array_column($report['rows'],'dimension'),true);$n=0;
        foreach ($report['rows'] as &$row) {
            $d=$row['dimension'];
            if (preg_match('/^\(withheld [1-9][0-9]{0,3}\)$/D',$d)||analytics_acquisition_label($name,$d,$approved)!==null) continue;
            do { $replacement='(withheld '.(++$n).')'; } while(isset($used[$replacement]));
            $used[$replacement]=true;$row['dimension']=$replacement;
        }
        unset($row);
    }
    unset($report);
    return $payload;
}
function analytics_breakdown_rows(array $report): array {
    $rows=[];$withheld=0;$sum=0.0;
    foreach ($report['rows'] as $row) {
        $m=$row['metrics'];$sum+=(float)$m['sessions'];
        if (preg_match('/^\(withheld [1-9][0-9]{0,3}\)$/D',$row['dimension'])) { $withheld++;continue; }
        $rows[]=['label'=>$row['dimension'],'sessions'=>$m['sessions'],'views'=>$m['screenPageViews'],
            'engagement'=>(float)$m['sessions']>0?(float)$m['engagedSessions']/(float)$m['sessions']*100:null];
    }
    usort($rows,static fn($a,$b)=>((float)$b['sessions']<=>(float)$a['sessions'])?:strcmp($a['label'],$b['label']));
    $limited=$report['thresholded']||$report['otherRow']||$report['sampled']||$report['rowCount']!==count($report['rows']);
    foreach ($rows as &$row) $row['share']=!$limited&&$sum>0?(float)$row['sessions']/$sum*100:null;
    unset($row);
    return ['rows'=>$rows,'withheld'=>$withheld,'limited'=>$limited,'reported'=>count($report['rows']),'total'=>$report['rowCount']];
}
function render_analytics_breakdown(string $title,?array $report,?array $previous=null,bool $compare=false): void {
    ?><section class="panel analytics-breakdown"><div class="panel-heading"><h2><?=escape($title)?></h2></div>
    <?php if ($report===null): ?><p class="report-no-data">No saved report for the selected period.</p></section><?php return; endif;
    $data=analytics_breakdown_rows($report);$prior=$previous?analytics_breakdown_rows($previous):null;
    $old=[];foreach ($prior['rows']??[] as $row) $old[$row['label']]=$row['sessions'];
    if ($data['limited']): ?><p class="small-muted">Provider limitations or row cap: <?=escape((string)$data['reported'])?> of <?=escape((string)$data['total'])?> rows. Shares and comparisons unavailable.</p><?php endif;
    if ($data['withheld']): ?><p class="small-muted"><?=escape((string)$data['withheld'])?> unapproved labels withheld for privacy. Their sessions remain in the reported-row share denominator.</p><?php endif;
    if (!$data['rows']): ?><p class="report-no-data">No displayable rows for this period.</p><?php else:
    ?><div class="table-scroll analytics-breakdown-table"><table><thead><tr><th scope="col">Segment</th><th scope="col">Sessions</th><th scope="col">Share</th><th scope="col">Views</th><th scope="col">Engagement rate</th><?php if ($compare): ?><th scope="col">Session change</th><?php endif; ?></tr></thead><tbody>
    <?php foreach ($data['rows'] as $row):
        $delta=$compare&&!$data['limited']&&$prior&&!$prior['limited']?analytics_overview_delta($row['sessions'],$old[$row['label']]??null):null;
        ?><tr><td><?=escape($row['label'])?></td><td><?=escape(analytics_dashboard_number($row['sessions']))?></td><td>
        <?php if ($row['share']===null): ?>—<?php else: ?><div class="analytics-share"><meter min="0" max="100" value="<?=escape(number_format(min(100,$row['share']),2,'.',''))?>"></meter><span><?=escape(number_format($row['share'],1))?>%</span></div><?php endif; ?>
        </td><td><?=escape(analytics_dashboard_number($row['views']))?></td><td><?=escape($row['engagement']===null?'—':number_format($row['engagement'],1).'%')?></td><?php if ($compare): ?><td><?=escape($delta??'—')?></td><?php endif; ?></tr><?php endforeach; ?>
    </tbody></table></div><p class="small-muted">Share of sessions in returned rows, not unique visitors.</p><?php endif; ?></section><?php
}
function render_analytics_acquisition(PDO $pdo,array $sources,string $from,string $to,?array $compare,string $section,DateTimeImmutable $now): void {
    $property=null;foreach ($sources as [$source,$key]) if ($source==='ga4-detail') $property=$key;
    if ($property===null) { echo '<p class="empty-state">Expanded GA4 collection is disabled.</p>';return; }
    $base=analytics_period_ui_read($pdo,$property,$from,$to);
    $extra=analytics_period_ui_read($pdo,$property,$from,$to,'ga4-acq-period');
    $oldBase=$compare?analytics_period_ui_read($pdo,$property,$compare[0],$compare[1]):null;
    $oldExtra=$compare?analytics_period_ui_read($pdo,$property,$compare[0],$compare[1],'ga4-acq-period'):null;
    $settled=$to<$now->setTimezone(new \DateTimeZone('Asia/Jerusalem'))->modify('-2 days')->format('Y-m-d');
    $compareRows=$compare!==null&&$settled;
    ?><p class="small-muted">Selected period: <?=escape(admin_date($from).' – '.admin_date($to))?><?php if ($compare): ?> · Comparison: <?=escape(admin_date($compare[0]).' – '.admin_date($compare[1]))?><?php endif; ?></p>
    <p class="small-muted">Core breakdowns updated: <?=escape($base?israel_time($base['collected_at']):'not collected')?> · Additional breakdowns updated: <?=escape($extra?israel_time($extra['collected_at']):'not collected')?>.<?php if ($compare&&!$settled): ?> Recent period comparisons withheld.<?php endif; ?></p>
    <div class="analytics-breakdown-grid"><?php
    $reports=$section==='acquisition'?['channels'=>['Traffic channels',$base,$oldBase],'sources'=>['Source / medium',$extra,$oldExtra],'campaigns'=>['Campaigns',$extra,$oldExtra]]:
        ['countries'=>['Countries',$base,$oldBase],'devices'=>['Device category',$base,$oldBase],'languages'=>['Languages',$extra,$oldExtra],'returning'=>['New / returning sessions',$extra,$oldExtra]];
    foreach ($reports as $key=>[$title,$current,$previous]) render_analytics_breakdown($title,
        $current['metrics']['reports'][$key]??null,analytics_period_pair_settled($current,$previous,$to,$compare,$now,$current===$base?'ga4-period':'ga4-acq-period')?($previous['metrics']['reports'][$key]??null):null,$compareRows);
    ?></div><?php
    if (!$base||!$extra): ?><p class="small-muted">Use Refresh selected period for core breakdowns and Refresh acquisition &amp; audience for additional reports.</p><?php endif;
}
