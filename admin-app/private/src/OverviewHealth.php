<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/JobMonitor.php';
require_once __DIR__.'/GithubMonitor.php';
require_once __DIR__.'/BackupInventory.php';

/** Keep observed faults separate from unavailable evidence and maintenance priorities. */
function overview_health_model(array $overview): array {
    $sections=$overview['sections'];$rows=[];$issues=[];$incompleteGroups=0;
    $add=static function(string $label,string $status,string $href,string $detail='',?string $issue=null)use(&$rows,&$issues):void {
        if(!in_array($status,['healthy','failed','warning','running','unknown','not_configured'],true))$status='unknown';
        $rows[]=compact('label','status','href','detail');
        if($issue!==null&&in_array($status,['failed','warning'],true))$issues[]=['label'=>$issue,'status'=>$status,'href'=>$href,'detail'=>$detail];
    };
    $group=static function(array $result,string $label,string $href)use($add,&$issues,&$incompleteGroups):void {
        if(($result['state']??'unknown')!=='available'||!$result['data']){
            $add($label,($result['state']??null)==='not_configured'?'not_configured':'unknown',$href);
            return;
        }
        $counts=array_fill_keys(['healthy','failed','warning','running','unknown','not_configured'],0);
        foreach($result['data'] as $task){
            $status=$task['status']??'unknown';
            if(!isset($counts[$status]))$status='unknown';
            $counts[$status]++;
            if(in_array($status,['failed','warning'],true))$issues[]=['label'=>$task['label'],'status'=>$status,'href'=>$href,'detail'=>$task['note']??''];
        }
        $status='healthy';foreach(['failed','warning','unknown','not_configured','running'] as $key)if($counts[$key]){$status=$key;break;}
        $detail=$counts['healthy'].'/'.count($result['data']).' healthy';
        foreach(['failed','warning','running','unknown','not_configured'] as $key)if($counts[$key])$detail.=' · '.$counts[$key].' '.str_replace('_',' ',$key);
        $add($label,$status,$href,$detail);
        if(in_array($status,['failed','warning'],true)&&($counts['unknown']||$counts['not_configured']))$incompleteGroups++;
    };
    if(isset($sections['jobs'])){
        $j=$sections['jobs']['data'];
        $group($j['tasks']??overview_result('unknown'),'Scheduled tasks','/admin/?page=jobs#scheduled-tasks');
        if(isset($j['providers']))$group($j['providers'],'Reporting by source','/admin/?page=jobs#provider-reporting');
        $s=$j['security']['data']??[];$status=$s['status']??'unknown';
        $detail=isset($s['at'])?job_time($s['at']):'';
        if(isset($s['counts']['pass']))$detail.=($detail?' · ':'').$s['counts']['pass'].' passed · '.($s['counts']['fail']??0).' findings · '.($s['counts']['warning']??0).' warnings';
        $add('Security audit',$status,'/admin/?page=jobs#security-audit',$detail,'Security audit findings require review');
        $d=$j['deployments']??overview_result('unknown');
        foreach(['deploy-hostinger-premium.yml'=>'Website deployment','admin-hostinger-deploy.yml'=>'Admin deployment'] as $key=>$label){
            $item=$d['data']['deployments'][$key]??[];$last=$item['latest']??null;$confirmed=$item['confirmed']??null;
            $status='unknown';
            $stamp=$confirmed?($confirmed['updated_at']??$confirmed['created_at']):null;
            $detail=$stamp?'Last confirmed: '.israel_time(str_replace(['T','Z'],[' ',''],$stamp)):'No confirmed deployment recorded';
            if(isset($d['data']['fetched_at'])&&!($d['data']['fresh']??false))$detail.=' · Snapshot: '.job_time($d['data']['fetched_at']);
            // A stale cache is not a current failure or a current success.
            if(($d['data']['fresh']??false)&&($item['available']??false)&&$last){
                $status=github_monitor_color($last['status']);
                if($status==='healthy'&&(!$confirmed||$last['id']!==$confirmed['id']||$last['attempt']!==$confirmed['attempt']))$status='unknown';
            }
            $add($label,$status,'/admin/?page=jobs&gh_branch=main&gh_scope=deployment#github-actions',$detail,$label.' requires review');
            if($confirmed&&isset($confirmed['id'])&&is_int($confirmed['id'])&&$confirmed['id']>0){
                $rows[count($rows)-1]['run_href']='https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/'.$confirmed['id'];
                $rows[count($rows)-1]['run_label']='Confirmed run #'.$confirmed['id'];
            }
        }
    }
    if(isset($sections['backups'])){
        $b=$sections['backups']['data'];$checks=$b['checks']??[];
        $status='unknown';$detail='';
        $faults=[];
        foreach(['storage','integrity','manual'] as $key)if(($checks[$key]['status']??null)==='fault')$faults[]=$checks[$key]['note'];
        $scheduled=$b['scheduled']??null;
        if($scheduled!==null)$detail='Last scheduled: '.job_time($scheduled);
        if($faults){$status='failed';$detail=implode(' · ',$faults);}
        elseif(($sections['backups']['state']??null)==='available'&&($b['count']??null)!==null){
            if($scheduled===null||$overview['as_of']-$scheduled>97200){$status='warning';if($scheduled===null)$detail='No scheduled backup recorded';}
            elseif(($checks['storage']['status']??null)==='healthy'&&($checks['integrity']['status']??null)==='healthy')$status='healthy';
        }
        $add('Database backups',$status,'/admin/?page=backups&backup_type=database',$detail,'Database backup requires review');
        $count=$b['count']??null;$used=$b['bytes']??null;$budget=$b['budget']??null;
        $rows[count($rows)-1]['metrics']=[
            ['Recognized database backups',$count===null?'Unavailable':number_format($count)],
            ['Latest database backup',($b['latest']??null)===null?'Not recorded':job_time($b['latest'])],
            ['Last checksum match',($b['verified']??null)===null?'Not recorded':job_time($b['verified'])],
            ['Storage used',backup_display_size($used).($budget!==null?' / '.backup_display_size($budget):'')],
        ];
    }
    if(isset($sections['pricing'])){
        $p=$sections['pricing']['data'];$status=$p['status']??'unknown';$detail='';
        foreach(['failed','overdue','different','pending','unknown'] as $key)if(!empty($p['counts'][$key]))$detail.=($detail?' · ':'').$p['counts'][$key].' '.$key;
        $add('Fare publication',$status,'/admin/?page=pricing',$detail,'Fare publication requires review');
        $counts=$p['counts']??[];
        $rows[count($rows)-1]['metrics']=[
            ['Published fares',isset($counts['published'])?number_format($counts['published']):'Unavailable'],
            ['Total routes',$counts?number_format(array_sum($counts)):'Unavailable'],
        ];
    }
    if(isset($sections['consents'])){
        $c=$sections['consents']['data']['health']['data']??[];$status=$c['configuration']['status']??'unknown';
        $detail=$c['configuration']['note']??'';
        if(!empty($c['storage']['expired'])||!empty($c['storage']['expired_rate'])){
            $status='warning';$detail='Expired consent records or rate-limit entries remain';
        }elseif($status==='healthy'){
            // Configuration and readable storage are not proof of end-to-end delivery.
            $detail='Configuration and storage checked';
            if(empty($c['storage']['last']))$status='unknown';
        }
        $add('Consent configuration',$status,'/admin/?page=consents#consent-health',$detail,'Consent collection requires review');
    }
    if(isset($sections['seo'])){
        $s=$sections['seo']['data'];$m=$s['metadata']['data']??[];$l=$s['links']['data']['states']??[];
        $meta=($m['missing']??0)+($m['noindex']??0)+($m['unread']??0);
        $broken=$l['broken']??0;
        $status=($meta||$broken)?'warning':((($s['metadata']['state']??null)==='available'&&($s['links']['state']??null)==='available')?'healthy':'unknown');
        $detail=[];
        foreach(['missing'=>'missing metadata','noindex'=>'noindex directives','unread'=>'unreadable pages'] as $key=>$label)if(!empty($m[$key]))$detail[]=$m[$key].' '.$label;
        if($broken)$detail[]=$broken.' broken targets';
        $add('SEO checks',$status,'/admin/?page=seo',implode(' · ',$detail),'SEO findings require review');
        if(isset($s['index'])){
            $i=$s['index']['data'];$errors=$i['error']??0;$excluded=$i['excluded']??0;
            $status=($errors||$excluded)?'warning':($s['index']['state']==='available'?'healthy':'unknown');
            if($s['index']['state']==='not_configured')$status='not_configured';
            $add('Google indexing',$status,'/admin/?page=seo',$errors||$excluded?$errors.' errors · '.$excluded.' excluded':'','Indexing findings require review');
        }
    }
    if(isset($sections['content'])){
        $b=$sections['content']['data']['review_bands']??null;
        $status=$b===null?'unknown':(($b['overdue']||$b['unknown'])?'warning':'healthy');
        $add('Content review',$status,'/admin/?page=content',$b===null?'':$b['overdue'].' overdue · '.$b['unknown'].' not recorded','Content review backlog');
    }
    // Sort definite failures first, then warnings; unknowns never count as proven faults.
    usort($issues,static fn($a,$b)=>($a['status']==='failed'?0:1)<=>($b['status']==='failed'?0:1));
    $unverified=$incompleteGroups+count(array_filter($rows,static fn($r)=>in_array($r['status'],['unknown','not_configured'],true)));
    $running=count(array_filter($rows,static fn($r)=>$r['status']==='running'));
    return ['rows'=>$rows,'issues'=>$issues,'unverified'=>$unverified,'running'=>$running];
}
function render_overview_attention(array $health): void {
    $issues=$health['issues'];$count=count($issues);
    ?><section class="panel overview-attention" id="overview-attention">
    <?php if($count): ?>
      <div class="panel-heading"><h2>Attention required</h2><span class="job-state job-state-<?=in_array('failed',array_column($issues,'status'),true)?'failed':'warning'?>"><?=$count?> <?=$count===1?'finding':'findings'?></span></div>
      <ul class="overview-attention-list"><?php foreach(array_slice($issues,0,5) as $item): ?>
        <li><a href="<?=escape($item['href'])?>"><span class="job-state job-state-<?=escape($item['status'])?>"><?=escape($item['label'])?></span><?php if($item['detail']!==''): ?><small><?=escape($item['detail'])?></small><?php endif; ?></a></li>
      <?php endforeach; ?></ul>
      <?php if($count>5): ?><details class="overview-more-findings"><summary><?=$count-5?> more findings</summary>
      <ul class="overview-attention-list"><?php foreach(array_slice($issues,5) as $item): ?>
        <li><a href="<?=escape($item['href'])?>"><span class="job-state job-state-<?=escape($item['status'])?>"><?=escape($item['label'])?></span><?php if($item['detail']!==''): ?><small><?=escape($item['detail'])?></small><?php endif; ?></a></li>
      <?php endforeach; ?></ul></details><?php endif; ?>
    <?php elseif(!$health['rows']): ?><p class="small-muted">No system observations available.</p>
    <?php elseif($health['unverified']||$health['running']): ?><div class="job-state job-state-unknown">No confirmed faults · Some checks unverified or in progress</div>
    <?php else: ?><div class="job-state job-state-healthy">All displayed checks healthy</div><?php endif; ?>
    <?php if($count&&$health['unverified']): ?><p class="small-muted overview-summary-note"><?=$health['unverified']?> status <?=$health['unverified']===1?'group':'groups'?> unverified or not configured.</p><?php endif; ?>
    </section><?php
}
function render_overview_system_status(array $health): void {
    if(!$health['rows'])return;
    ?><section class="panel overview-summary" id="overview-system-status">
      <div class="panel-heading"><h2>System status</h2><a href="#overview-attention">Back to top ↑</a></div>
      <dl class="overview-status-list"><?php foreach($health['rows'] as $r): ?>
        <div class="overview-status-row"><dt><a href="<?=escape($r['href'])?>"><?=escape($r['label'])?></a><?php if($r['detail']!==''): ?><small><?=escape($r['detail'])?></small><?php endif; ?>
          <?php foreach($r['metrics']??[] as [$label,$value]): ?><small><?=escape($label)?>: <?=escape($value)?></small><?php endforeach; ?>
          <?php if(isset($r['run_href'],$r['run_label'])): ?><small><a href="<?=escape($r['run_href'])?>" target="_blank" rel="noopener noreferrer"><?=escape($r['run_label'])?></a></small><?php endif; ?>
        </dt><dd class="job-state job-state-<?=escape($r['status'])?>"><?=escape(job_status_label($r['status']))?></dd></div>
      <?php endforeach; ?></dl>
    </section><?php
}
