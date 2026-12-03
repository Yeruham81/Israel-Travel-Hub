<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/FarePublish.php';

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

/** Latest successful source save, not a draft or an assumed deployment. */
function fare_last_saves(): array {
    $rows=query_all("SELECT a.item_id,a.occurred_at,a.details_json,u.username,u.full_name
        FROM admin_audit a
        JOIN (SELECT MAX(id) AS id FROM admin_audit WHERE module='pricing' AND action='fare_saved' GROUP BY item_id) last_save ON last_save.id=a.id
        LEFT JOIN admin_users u ON u.id=a.actor_id");
    $result=[];
    $catalog=airport_starting_fare_registry();
    foreach($rows as $row) {
        $id=(string)$row['item_id'];
        if(!isset($catalog[$id])) continue;
        try {$data=json_decode((string)$row['details_json'],true,8,JSON_THROW_ON_ERROR);}
        catch (\Throwable $e) {continue;}
        if(!is_array($data)||!is_int($data['new_amount']??null)||$data['new_amount']<100||$data['new_amount']>15000
            ||!is_string($data['commit']??null)||!preg_match('/^[a-f0-9]{40}$/D',$data['commit'])) continue;
        $result[$id]=['amount'=>$data['new_amount'],'commit'=>$data['commit'],'at'=>$row['occurred_at'],
            'by'=>trim((string)$row['full_name'])!==''?(string)$row['full_name']:(string)($row['username']??'Unknown')];
    }
    return $result;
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
    render_fare_table($user,$snapshot,$last,seo_publish_token()!=='',$historyAvailable);
}

function render_fare_table(array $user,?array $snapshot,array $last,bool $configured,bool $historyAvailable=true): void {
    $catalog=airport_starting_fare_registry();
    $canEdit=fare_publish_allowed($user)&&$snapshot!==null&&$configured;
    $pending=false;
    foreach($last as $id=>$save) if(isset($catalog[$id])&&($snapshot['amounts'][$id]??null)!==$save['amount']) $pending=true;
    ?>
    <section class="panel fare-panel">
      <div class="panel-heading"><h2>Airport transfer fares</h2><a href="/airport-transfers/" target="_blank" rel="noopener noreferrer">View airport transfers ↗</a></div>
      <p class="muted">One-way weekday starting fares in ILS, per vehicle, for up to four passengers.</p>
      <?php if($snapshot===null): ?><p class="alert alert-error">Verified publication is unavailable. Reference prices are shown; editing is disabled until a verified deployment is available.</p>
      <?php elseif(!$configured&&fare_publish_allowed($user)): ?><p class="alert alert-error">The GitHub publishing connection is not configured.</p>
      <?php elseif(!fare_publish_allowed($user)): ?><p class="small-muted">Read-only access.</p><?php endif; ?>
      <?php if($pending): ?><p class="notice-strip">A saved fare is not yet confirmed in the deployed prices. Check Automation &amp; logs before saving again.</p><?php endif; ?>
      <?php if(!$historyAvailable): ?><p class="small-muted">Last-update information is temporarily unavailable.</p><?php endif; ?>
      <?php if($snapshot!==null): ?><p class="small-muted">Origin prices verified: <?=escape(israel_time($snapshot['verified_at']))?> · <a href="/admin/?page=pricing">Refresh</a></p><?php endif; ?>
      <?php if($canEdit): ?><form method="post" action="/admin/?page=pricing" data-fares-form>
      <?=csrf_field()?><input type="hidden" name="action" value="publish_fares"><input type="hidden" name="published_commit" value="<?=escape($snapshot['commit'])?>"><?php endif; ?>
      <div class="table-scroll"><table class="fare-table"><thead><tr><th scope="col">Destination</th><th scope="col"><?=$snapshot===null?'Reference fare (₪)':'Fare (₪)'?></th><th scope="col">Last updated</th><th scope="col">Updated by</th><th scope="col">Publication</th><?php if($canEdit): ?><th scope="col">Actions</th><?php endif; ?></tr></thead><tbody>
      <?php foreach($catalog as $id=>$rate):
        $amount=$snapshot['amounts'][$id]??$rate['amount'];$save=$last[$id]??null;
        $match=$snapshot!==null&&$save!==null&&$amount===$save['amount'];
        $verified=$match&&strtotime($snapshot['verified_at'])>=strtotime((string)$save['at'].' UTC');
        $status=$snapshot===null?'Unverified':($save===null?'Published':($verified?'Published':'Not yet verified'));
        ?>
        <tr><td><strong><?=escape($rate['label'])?></strong><small class="fare-page-links"><?php foreach(fare_page_links($id) as $label=>$path): ?><a href="<?=escape($path)?>" target="_blank" rel="noopener noreferrer"><?=escape($label)?> ↗</a><?php endforeach; ?></small></td>
        <td><?php if($canEdit): ?><input type="hidden" name="baselines[<?=escape($id)?>]" value="<?=$amount?>"><input type="number" class="fare-amount" name="amounts[<?=escape($id)?>]" min="100" max="15000" step="1" value="<?=$amount?>" data-fare-input data-original="<?=$amount?>" aria-label="Fare in ILS for <?=escape($rate['label'])?>" required><?php else: ?>₪<?=number_format($amount)?><?php endif; ?></td>
        <td><?= $save===null?'—':escape(israel_time((string)$save['at']))?></td><td><?= $save===null?'—':escape($save['by'])?></td>
        <td><span class="status"><?=escape($status)?></span><?php if($save!==null&&!$verified): ?><small class="fare-page-links">Saved: ₪<?=number_format($save['amount'])?></small><?php endif; ?></td>
        <?php if($canEdit): ?><td><button type="submit" class="secondary" name="save_route" value="<?=escape($id)?>" data-fare-row-save>Save</button></td><?php endif; ?></tr>
      <?php endforeach; ?></tbody></table></div>
      <?php if($canEdit): ?><div class="fare-footer"><small class="small-muted" data-fare-form-status aria-live="polite">Changes are published automatically after validation.</small><button class="primary" type="submit" name="save_route" value="all" data-fare-save-all>Save all changes</button></div></form><?php endif; ?>
      <p class="small-muted">Publication refers to the verified Hostinger origin. Cached copies may update later. Last updated refers to the latest saved fare change in this panel.</p>
    </section><?php
}
