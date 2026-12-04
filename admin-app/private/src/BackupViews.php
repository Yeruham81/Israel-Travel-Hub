<?php
declare(strict_types=1);

namespace ITH\Admin;

require_once __DIR__.'/BackupInventory.php';

function backup_inventory_notice(array $inventory,string $empty): void {
    if ($inventory['state']==='unavailable') {
        echo '<p class="empty-state">Backup inventory unavailable. No conclusion can be drawn about stored backups.</p>';
    } elseif (!$inventory['rows']) {
        echo '<p class="empty-state">'.escape($empty).'</p>';
    }
    if ($inventory['unknown']>0) echo '<p class="small-muted"><span class="status warn">Review required</span> '.(int)$inventory['unknown'].' unrecognized or incomplete entries are not listed. A running backup may temporarily be counted here.</p>';
    if ($inventory['truncated']) echo '<p class="small-muted">Showing the latest '.count($inventory['rows']).' of '.(int)$inventory['total'].' recognized entries.</p>';
}
function render_backup_deployments(array $inventory,string $kind): void {
    $website=$kind==='website';
    ?><section class="panel"><div class="panel-heading"><h2><?=$website?'Website deployment backups':'Admin application backups'?></h2><span class="small-muted">Retention: <?=$website?'3 successful deployments':'5 successful deployments (planned)'?></span></div>
    <p class="small-muted"><?=$website?'Rollback snapshots of files replaced during static deployments, not full website archives.':'Private snapshots of previous administration code. Older snapshots may contain only web and source code.'?></p>
    <?php backup_inventory_notice($inventory,$website?'No recognized website deployment backups found.':'No recognized admin application backups found.');
    if ($inventory['rows']): ?><div class="table-scroll"><table class="backup-table"><thead><tr><th scope="col">Run ID</th><th scope="col">Last modified (Israel time)</th><th scope="col">Size</th><th scope="col"><?=$website?'Asset manifest':'Snapshot contents'?></th><th scope="col">Deployment evidence</th></tr></thead><tbody>
    <?php foreach ($inventory['rows'] as $r): ?><tr><td><code><?=escape($r['id'])?></code></td><td><?=escape(israel_time($r['modified_at']))?></td><td><?=escape(backup_display_size($r['bytes']))?></td>
    <td><?php if($website): ?><?=$r['manifest']?'Present':'Not recorded'?><?php else: ?><?=escape(implode(', ',array_keys(array_filter(['Web'=>$r['web'],'Source'=>$r['src'],'CLI'=>$r['bin'],'Schema'=>$r['schema']])) )?:'Not recorded')?><?php endif; ?></td>
    <td><span class="status<?=$r['success']?'':' warn'?>"><?=$r['success']?'Success marker present':'Not confirmed'?></span></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?>
    <p class="small-muted">A deployment success marker is not a checksum or restore test. Sizes are logical file sizes; unavailable means the scan was incomplete or unsafe.</p></section><?php
}
function render_backup_database(array $inventory): void {
    $labels=['scheduled'=>'Scheduled','manual'=>'Manual','pre-schema'=>'Pre-schema change'];
    ?><section class="panel"><div class="panel-heading"><h2>Database backups</h2><span class="small-muted">Compressed SQL · private storage</span></div>
    <p class="small-muted">Daily 14 · Weekly 8 · Monthly 6 · Manual 5 · Pre-schema 5. Scheduled calendar buckets can share the same backup.</p>
    <?php backup_inventory_notice($inventory,'No recognized database backups found. Automatic backups must be configured after deployment.');
    if ($inventory['rows']): ?><div class="table-scroll"><table class="backup-table"><thead><tr><th scope="col">Created (Israel time)</th><th scope="col">Backup ID</th><th scope="col">Type</th><th scope="col">Compressed size</th><th scope="col">Retention</th><th scope="col">Evidence</th></tr></thead><tbody>
    <?php foreach($inventory['rows'] as $r): ?><tr><td><?=escape(israel_time($r['date']->format('Y-m-d H:i:s')))?></td><td><code><?=escape($r['id'])?></code></td><td><?=escape($labels[$r['kind']])?></td><td><?=escape(backup_display_size($r['bytes']))?></td><td><?=$inventory['unknown']?'Review required':($r['retained']?'Retained by policy':'Eligible for policy cleanup')?></td><td><span class="status">Manifest present</span></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?>
    <p class="small-muted">The manifest and file metadata are checked for consistency. A fresh checksum verification is not performed when viewing this page. Restore testing is separate.</p></section><?php
}
function render_backups(array $user): void {
    require_permission($user,'backups');
    $domain=dirname(__DIR__,2);
    $filter=backup_view_filter($_GET['backup_type']??null);
    ?><div class="notice-strip"><strong>Backup inventory</strong><span> Local backups are stored outside public_html. Hostinger account-level backups are managed separately in hPanel.</span></div>
    <section class="panel"><form class="analytics-filters" method="get" action="/admin/"><input type="hidden" name="page" value="backups"><label>Backup type<select name="backup_type">
    <?php foreach(['all'=>'All backups','database'=>'Database','website'=>'Website deployments','admin'=>'Admin application'] as $key=>$label): ?><option value="<?=escape($key)?>"<?=$filter===$key?' selected':''?>><?=escape($label)?></option><?php endforeach; ?>
    </select></label><button class="secondary" type="submit">Apply</button><a href="/admin/?page=backups">Reset</a></form></section>
    <?php
    if (in_array($filter,['all','database'],true)) render_backup_database(backup_database_inventory($domain));
    if (in_array($filter,['all','website'],true)) render_backup_deployments(backup_deployment_inventory($domain,'website'),'website');
    if (in_array($filter,['all','admin'],true)) render_backup_deployments(backup_deployment_inventory($domain,'admin'),'admin');
    // Preserve the existing registry without treating its historical records
    // as additional filesystem backups. Never output storage_reference.
    if ($filter==='all'&&in_array($user['role'],['owner','admin'],true)) {
        try { $row=query_one('SELECT COUNT(*) AS n FROM admin_backups'); }
        catch (\Throwable $e) { $row=null; }
        if ($row===null||(int)$row['n']>0) {
            ?><section class="panel"><div class="panel-heading"><h2>Legacy backup records</h2></div>
            <p class="small-muted"><?=$row===null?'Legacy registry unavailable.':((int)$row['n'].' historical registry records retained. They are not counted as additional filesystem backups or proof of backup availability.')?></p></section><?php
        }
    }
}
