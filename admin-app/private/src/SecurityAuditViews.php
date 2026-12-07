<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/SecurityAuditState.php';
function security_manual_action(array $user): never {
    assert_post_csrf();require_permission($user,'jobs');
    if(($user['role']??null)!=='owner'){
        audit_access_denied($user,'jobs');http_response_code(403);throw new \RuntimeException('Only owners may request a security audit.');
    }
    $r=security_request(dirname(__DIR__),(int)$user['id'],time());
    $ok=audit_best_effort((int)$user['id'],'security_audit_request','jobs',$r['id'],['status'=>'queued']);
    notice('Security audit requested. The private worker will process it.'.($ok?'':' Audit recording unavailable.'));
    redirect('jobs');
}
function render_security_audit(array $user,int $now): void {
    $s=security_current(dirname(__DIR__),$now);$r=$s['report'];$request=$s['request'];
    ?><section class="panel" id="security-audit"><div class="panel-heading"><h2>Security Audit</h2><span class="job-state job-state-<?=escape($s['status'])?>"><?=escape(job_status_label($s['status']))?></span></div>
    <?php if($s['note']!=='Latest recorded security observations'): ?><p class="small-muted"><?=escape($s['note'])?></p><?php endif; ?>
    <?php if($s['activation']!==null&&$user['role']==='owner'): ?>
    <form method="post" action="/admin/?page=jobs"><?=csrf_field()?><input type="hidden" name="action" value="security_audit_request"><button type="submit" class="secondary" <?=($request&&in_array($request['status'],['queued','running'],true)&&$now-$request['updated']<900)?'disabled':''?>>Run security audit</button></form>
    <?php if($request): ?><p class="small-muted">Manual request: <?=escape(ucfirst($request['status']))?> · <?=escape(job_time($request['updated']))?></p><?php endif; endif; ?>
    <?php if($r): ?><p class="small-muted">Last observation: <?=escape(job_time($r['at']))?> · <?=escape(ucfirst($r['mode']))?></p>
    <div class="stat-grid account-stats"><?php foreach(['pass'=>'Passed','fail'=>'Findings','warning'=>'Warnings','unknown'=>'Unknown'] as $key=>$label): ?><div class="stat-card"><span class="stat-label"><?=escape($label)?></span><strong class="stat-value"><?=(int)$r['counts'][$key]?></strong></div><?php endforeach; ?></div>
    <details class="job-fold job-fold-inner" id="security-checks"><summary><h3>Check results</h3><span class="job-fold-meta"><?=count($r['checks'])?> checks</span></summary><div class="job-fold-body"><div class="table-scroll"><table class="job-health-table"><thead><tr><th>Check</th><th>Result</th><th>Count / value</th></tr></thead><tbody>
    <?php foreach(security_check_labels() as $key=>$label): $c=$r['checks'][$key];$color=$s['status']==='unknown'&&$now-$r['at']>SECURITY_REPORT_MAX_AGE?'unknown':match($c['status']){'pass'=>'healthy','fail'=>'failed','warning'=>'warning',default=>'unknown'}; ?>
    <tr><td><?=escape($label)?></td><td><span class="job-state job-state-<?=$color?>"><?=escape(ucfirst($c['status']))?></span></td><td><?=(int)$c['count']?></td></tr>
    <?php endforeach; ?></tbody></table></div></div></details>
    <?php else: ?><p class="empty-state">No validated security report recorded.</p><?php endif; ?></section><?php
}
