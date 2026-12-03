<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/FareMonitor.php';

/** Fixed paths only: the shared hub plus dedicated service and guide when available. */
function fare_page_links(string $id): array {
    $rate=fare_record($id);
    $links=['All transfers'=>'/airport-transfers/'];
    if($rate['path']!=='/airport-transfers/') {
        $slug=$id==='dead-sea'?'ein-bokek':$id;
        $links['Transfer']='/airport-transfers/'.$slug.'/';
        $links['Guide']=$rate['path'];
    }
    return $links;
}

function fare_form_input(array $input): array {
    $route=$input['save_route']??null;
    $amounts=$input['amounts']??null;$baselines=$input['baselines']??null;
    if(!is_string($route)||!is_array($amounts)||!is_array($baselines)) throw new \RuntimeException('Invalid fare selection.');
    $catalog=airport_starting_fare_registry();
    if(array_diff_key($amounts,$catalog)||array_diff_key($baselines,$catalog)
        ||array_diff_key($amounts,$baselines)||array_diff_key($baselines,$amounts)) throw new \RuntimeException('Invalid fare selection.');
    if($route!=='all') {
        if(!isset($catalog[$route])||!array_key_exists($route,$amounts)||!array_key_exists($route,$baselines)) throw new \RuntimeException('Invalid fare selection.');
        $amounts=[$route=>$amounts[$route]];$baselines=[$route=>$baselines[$route]];
    }
    return ['published_commit'=>$input['published_commit']??null,'amounts'=>$amounts,'baselines'=>$baselines];
}

function render_fares(array $user): void {
    require_permission($user,'pricing');
    $snapshot=fare_deployed_snapshot();
    $last=[];$historyAvailable=true;
    try {$last=fare_last_saves();}
    catch (\Throwable $e) {$historyAvailable=false;}
    $github=[];
    foreach($last as $id=>$save) if(fare_publication_state($snapshot,$id,$save,[],time())['state']!=='published') {
        try {$github=github_recent_runs();} catch (\Throwable $e) {}
        break;
    }
    $github['fare_deploy']=fare_deployment_info();
    render_fare_table($user,$snapshot,$last,seo_publish_token()!=='',$historyAvailable,$github);
}

function render_fare_table(array $user,?array $snapshot,array $last,bool $configured,bool $historyAvailable=true,array $github=[]): void {
    $catalog=airport_starting_fare_registry();
    $summary=fare_publication_summary($snapshot,$last,$github,time());
    $pending=$summary['counts']['pending']>0;
    $overdue=$summary['counts']['overdue']>0;
    $problem=$summary['counts']['failed']+$summary['counts']['different']>0;
    $poll=$pending?15:($overdue?60:0);
    $canEdit=fare_publish_allowed($user)&&$snapshot!==null&&$configured&&!$pending&&!$overdue;
    $publicVerified=($snapshot['public_status']??null)==='verified'&&!empty($snapshot['public_verified_at']);
    $fareHeading=$snapshot===null?'Reference fare (₪)':($publicVerified?'Live fare (₪)':'Origin fare (₪)');
    ?>
    <section class="panel fare-panel" data-fare-panel data-fare-poll="<?=$poll?>">
      <div class="panel-heading"><h2>Airport transfer fares</h2><a href="/airport-transfers/" target="_blank" rel="noopener noreferrer">View airport transfers ↗</a></div>
      <p class="muted">One-way weekday starting fares in ILS, per vehicle, for up to four passengers.</p>
      <?php if($snapshot===null): ?><p class="alert alert-error">Verified publication is unavailable. Reference prices are shown; editing is disabled until a verified deployment is available.</p>
      <?php elseif(!$configured&&fare_publish_allowed($user)): ?><p class="alert alert-error">The GitHub publishing connection is not configured.</p>
      <?php elseif(!fare_publish_allowed($user)): ?><p class="small-muted">Read-only access.</p><?php endif; ?>
      <?php if($poll): ?><p class="notice-strip" role="status">A saved fare is awaiting public verification. Status updates automatically; editing resumes after publication. <a href="/admin/?page=jobs#fare-publication">Automation &amp; logs</a></p><?php elseif($problem): ?><p class="alert alert-error">Publication needs attention. <a href="/admin/?page=jobs#fare-publication">Automation &amp; logs</a></p><?php endif; ?>
      <?php if(!$historyAvailable): ?><p class="small-muted">Last-update information is temporarily unavailable.</p><?php endif; ?>
      <p class="small-muted" data-fare-refresh-note aria-live="polite"><?php if($publicVerified): ?>Public prices verified: <?=escape(israel_time($snapshot['public_verified_at']))?> · <?php elseif($snapshot!==null): ?>Origin prices verified: <?=escape(israel_time($snapshot['verified_at']))?> · <?php endif; ?><a href="/admin/?page=pricing">Refresh</a></p>
      <?php if($canEdit): ?><form method="post" action="/admin/?page=pricing" data-fares-form>
      <?=csrf_field()?><input type="hidden" name="action" value="publish_fares"><input type="hidden" name="published_commit" value="<?=escape($snapshot['commit'])?>"><?php endif; ?>
      <div class="table-scroll"><table class="fare-table"><thead><tr><th scope="col">Destination</th><th scope="col"><?=escape($fareHeading)?></th><th scope="col">Saved fare</th><th scope="col">Last updated</th><th scope="col">Updated by</th><th scope="col">Publication</th><th scope="col">Verified at</th><?php if($canEdit): ?><th scope="col">Actions</th><?php endif; ?></tr></thead><tbody>
      <?php foreach($catalog as $id=>$rate):
        $amount=$snapshot['amounts'][$id]??$rate['amount'];$save=$last[$id]??null;
        $publication=fare_publication_state($snapshot,$id,$save,$github,time());
        $verified=$publication['state']==='published';$status=$publication['label'];
        $color=match($publication['state']){'published'=>'published','pending'=>'pending','failed'=>'failed','overdue','different'=>'warning',default=>'unknown'};
        ?>
        <tr><td><strong><?=escape($rate['label'])?></strong><small class="fare-page-links"><?php foreach(fare_page_links($id) as $label=>$path): ?><a href="<?=escape($path)?>" target="_blank" rel="noopener noreferrer"><?=escape($label)?> ↗</a><?php endforeach; ?></small></td>
        <td><?php if($canEdit): ?><input type="hidden" name="baselines[<?=escape($id)?>]" value="<?=$amount?>"><input type="number" class="fare-amount" name="amounts[<?=escape($id)?>]" min="100" max="15000" step="1" value="<?=$amount?>" data-fare-input data-original="<?=$amount?>" aria-label="Fare in ILS for <?=escape($rate['label'])?>" required><?php elseif($snapshot===null&&$save!==null): ?>—<?php else: ?>₪<?=number_format($amount)?><?php endif; ?></td>
        <td><?=$save===null?'—':'₪'.number_format($save['amount'])?></td>
        <td><?= $save===null?'—':escape(israel_time((string)$save['at']))?></td><td><?= $save===null?'—':escape($save['by'])?></td>
        <td><span class="status fare-status fare-status-<?=$color?>"><?=escape($status)?></span><?php if($publication['run']!==null): ?><small class="fare-page-links"><a href="<?=escape($publication['run']['url'])?>" target="_blank" rel="noopener noreferrer" ><?=($publication['run']['file']??null)==='deploy-hostinger-premium.yml'?'Deployment run':'Validation run'?> ↗</a></small><?php endif; ?></td>
        <td><?=$verified?escape(israel_time($snapshot['public_verified_at'])):'—'?></td>
        <?php if($canEdit): ?><td><button type="submit" class="secondary" name="save_route" value="<?=escape($id)?>" data-fare-row-save>Save</button></td><?php endif; ?></tr>
      <?php endforeach; ?></tbody></table></div>
      <?php if($canEdit): ?><div class="fare-footer"><small class="small-muted" data-fare-form-status aria-live="polite">Changes are published automatically after validation.</small><button class="primary" type="submit" name="save_route" value="all" data-fare-save-all>Save all changes</button></div></form><?php endif; ?>
      <p class="small-muted">Published means the public HTML and currency inputs were verified through normal requests to all fare pages. Verified at is the most recent public verification, not necessarily the original publication time. Last updated is the time of the saved change.</p>
    </section><?php
}
