<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once __DIR__.'/NotificationRunner.php';

function notification_result_label(?string $result): string {
    return match($result) {
        'accepted'=>'Accepted by Brevo','pending'=>'Attempt pending / unconfirmed','configuration'=>'Not configured',
        'authorization'=>'Authorization failed','rate_limit'=>'Rate limited','rejected'=>'Rejected','unconfirmed'=>'Delivery unconfirmed',default=>'Not attempted',
    };
}
function render_notification_settings(array $user): void {
    if(($user['role']??null)!=='owner') return;
    $private=dirname(__DIR__);$s=notification_load_settings($private);
    ?><section class="panel" id="notification-settings"><div class="panel-heading"><h2>Notification settings</h2><span class="small-muted">Owner only</span></div>
    <?php if($s===null): ?><p class="empty-state">Notification settings unavailable. Automatic sending is blocked.</p></section><?php return;endif;
    $mail=notification_mail_config(config())!==null;
    ?><p class="small-muted">Configure the recipient, send a test, confirm receipt, then enable. Automatic sending also requires the private scheduled runner.</p>
    <p><span class="job-state job-state-<?=$s['enabled']?'healthy':'unknown'?>"><?=$s['enabled']?'Enabled in settings':'Disabled'?></span> <span class="small-muted">Brevo transport: <?=$mail?'Configured (not proof of delivery)':'Not configured'?></span></p>
    <?php $runner=notification_runner_read($private);$health=notification_runner_health($runner,$s,time()); ?>
    <h3>Notification scheduler</h3>
    <p><span class="job-state job-state-<?=$health['status']==='healthy'?'healthy':($health['status']==='failed'?'failed':($health['status']==='warning'?'warning':'unknown'))?>"><?=escape(job_status_label($health['status']))?></span> <?=escape($health['note'])?></p>
    <p class="small-muted">Expected cadence: every five minutes. Last scheduled check: <?=escape(job_time($runner['last_scheduled']??null))?> · Last successful scheduled check: <?=escape(job_time($runner['last_scheduled_success']??null))?>.</p>
    <?php if($runner!==null): ?><p class="small-muted">Latest <?=escape($runner['mode'])?> check: <?=escape(job_time($runner['started']))?> · <?=escape(ucfirst($runner['status']))?> · Critical: <?=escape(str_replace('_',' ',$runner['critical']))?> · Daily: <?=escape(str_replace('_',' ',$runner['daily']))?>.</p><?php endif; ?>
    <form method="post" action="/admin/?page=jobs" class="form-grid">
      <?=csrf_field()?><input type="hidden" name="action" value="notification_settings"><input type="hidden" name="revision" value="<?=$s['revision']?>">
      <label>Notification email<input type="email" name="recipient" maxlength="254" value="<?=escape($s['recipient'])?>"></label>
      <label>Repeated alert interval<?php form_select('interval_hours',['1'=>'1 hour','6'=>'6 hours','12'=>'12 hours','24'=>'24 hours'],(string)$s['interval_hours']); ?></label>
      <label>Daily report time (Israel)<input type="time" name="report_time" required value="<?=escape($s['report_time'])?>"></label>
      <?php foreach(['critical'=>'Critical error alerts','recovery'=>'Confirmed service recovery notices','daily'=>'Daily system report','only_errors'=>'Send daily report only when issues or warnings exist'] as $key=>$label): ?>
      <label class="inline-check"><input type="checkbox" name="<?=escape($key)?>" value="1" <?=$s[$key]?'checked':''?>> <?=escape($label)?></label>
      <?php endforeach; ?>
      <label class="inline-check"><input type="checkbox" name="confirm_received" value="1" <?=$s['verified']?'checked':''?> <?=$s['test_result']==='accepted'?'':'disabled'?>> I received the test email at the saved address</label>
      <label class="inline-check"><input type="checkbox" name="enabled" value="1" <?=$s['enabled']?'checked':''?>> Enable automatic notifications</label>
      <button type="submit" class="primary">Save notification settings</button>
    </form>
    <p class="small-muted">Changing the recipient or sending another test disables automatic notifications until receipt is reconfirmed. A test acceptance is not proof of inbox receipt. Repeated test attempts are limited to one per five minutes.</p>
    <form method="post" action="/admin/?page=jobs"><?=csrf_field()?><input type="hidden" name="action" value="notification_test"><input type="hidden" name="revision" value="<?=$s['revision']?>">
    <button class="secondary" type="submit" <?=$mail&&$s['recipient']!==''?'':'disabled'?>>Send test email</button></form>
    <p class="small-muted">Last test: <?=escape(job_time($s['test_at']))?> · <?=escape(notification_result_label($s['test_result']))?> · <?=$s['verified']?'Receipt confirmed by owner':'Receipt not confirmed'?></p>
    <?php $history=notification_history_read($private); ?>
    <h3>Notification delivery history</h3>
    <?php if($history===null): ?><p class="empty-state">Notification delivery history unavailable.</p><?php elseif(!$history): ?><p class="empty-state">No notification attempts recorded.</p><?php else: ?>
    <div class="table-scroll"><table class="job-health-table"><thead><tr><th>Attempted</th><th>Type</th><th>Result</th><th>Items</th></tr></thead><tbody>
    <?php foreach(array_slice($history,0,25) as $r): ?><tr><td><?=escape(job_time($r['at']))?></td><td><?=escape(ucfirst($r['type']))?></td><td><span class="job-state job-state-<?=$r['result']==='accepted'?'healthy':($r['result']==='pending'?'unknown':'warning')?>"><?=escape(notification_result_label($r['result']))?></span></td><td><?=(int)$r['count']?></td></tr><?php endforeach; ?>
    </tbody></table></div><p class="small-muted">Latest <?=min(25,count($history))?> attempts. Alert batches may include confirmed recovery notices. Private history retains up to 200 attempts, with records older than 365 days removed on new attempts.</p><?php endif; ?>
    </section><?php
}
