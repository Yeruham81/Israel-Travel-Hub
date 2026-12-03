<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/Redirects.php';
require_once __DIR__.'/SeoInventory.php';
require_once __DIR__.'/SeoPublish.php';
require_once __DIR__.'/SeoSearchConsole.php';
require_once __DIR__.'/SeoIndexInspection.php';
require_once __DIR__.'/SeoSearchQueries.php';
require_once __DIR__.'/SeoInternalLinks.php';
require_once __DIR__.'/SeoPageExport.php';
require_once __DIR__.'/AuditTrail.php';

function render_header(string $title, ?array $user = null, string $page = 'dashboard'): void {
    $navigation = [
        'dashboard' => ['Overview', '▦'],
        'analytics' => ['Analytics', '▥'],
        'affiliate' => ['Affiliate', '↗'],
        'inbox' => ['Messages', '✉'],
        'consents' => ['Cookie consent', '◉'],
        'redirects' => ['301 redirects', '↪'],
        'seo' => ['SEO manager', '◎'],
        'pricing' => ['Fares', '₪'],
        'backups' => ['Backups', '▤'],
        'jobs' => ['Automation & logs', '⚙'],
        'users' => ['Users & access', '♙'],
        'audit' => ['Audit trail', '≡'],
    ];
    ?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title><?=escape($title)?> · <?=escape(APP_NAME)?></title>
<link rel="stylesheet" href="/admin/assets/admin.css">
<?php if ($user): ?><script src="/admin/assets/admin.js" defer></script><?php endif; ?>
</head>
<body class="<?= $user ? 'logged-in' : 'login-screen' ?>">
<?php if ($user): ?>
<div class="admin-layout">
<aside class="sidebar" aria-label="Administration navigation">
  <div class="brand"><span class="brand-mark">IT</span><span>Israel Taxi & Travel<small>Administration</small></span></div>
  <nav>
    <?php foreach ($navigation as $id => [$label,$symbol]): if (!empty($user['must_change_password']) || !role_allows((string) $user['role'], $id)) continue; ?>
      <a href="/admin/?page=<?=escape($id)?>" class="<?= $id === $page ? 'current' : '' ?>" <?= $id === $page ? 'aria-current="page"' : '' ?>>
      <span class="nav-icon" aria-hidden="true"><?=escape($symbol)?></span><span><?=escape($label)?></span></a>
    <?php endforeach; ?>
  </nav>
  <div class="sidebar-foot"><a href="/" target="_blank" rel="noopener noreferrer">View website ↗</a></div>
</aside>
<div class="work-area">
<header class="topbar"><div><span class="eyebrow">Site operations</span><h1><?=escape($title)?></h1></div>
<div class="account"><span class="avatar"><?=escape(strtoupper(substr((string)$user['username'],0,1)))?></span><span class="account-label"><?=escape($user['username'])?><small><?=escape(ucwords(str_replace('_',' ',(string)$user['role'])))?></small></span>
<?php if (empty($user['must_change_password'])): ?><a class="account-password-link" href="/admin/?page=password">Change password</a><?php endif; ?>
<form method="post" action="/admin/"><?=csrf_field()?><input type="hidden" name="action" value="logout"><button class="logout" type="submit">Sign out</button></form></div></header>
<div class="main-content">
<?php if ($flash = consume_notice()): ?>
<?php render_admin_notice((string)$flash['message'],(string)$flash['type']); ?>
<?php endif; ?>
<?php else: ?>
<?php endif; ?>
<?php
}
function render_admin_notice(string $message,string $type='success'): void {
    ?><div role="<?=$type==='error'?'alert':'status'?>" class="alert admin-notice <?=$type==='error'?'alert-error':''?>">
    <span><?=escape($message)?></span><button type="button" class="notice-close" data-dismiss-notice aria-label="Dismiss notification" title="Dismiss notification">×</button></div><?php
}
function render_footer(?array $user = null): void {
    if ($user) echo '</div><footer class="site-footer">Private administration · Activity is audited · Published content requires a reviewed deployment</footer></div></div>';
    echo '</body></html>';
}
function form_select(string $name, array $values, string $current): void {
    echo '<select name="'.escape($name).'">';
    foreach ($values as $value => $label) {
        echo '<option value="'.escape((string)$value).'" '.($current === (string)$value ? 'selected' : '').'>'.escape((string)$label).'</option>';
    }
    echo '</select>';
}
function render_login(?string $error = null): void {
    render_header('Sign in');
    ?><main class="login-card">
      <div class="login-brand"><span class="brand-mark">IT</span><span>Israel Taxi & Travel<small>Secure administration</small></span></div>
      <h1>Welcome back</h1><p class="muted">Sign in to manage the website, communications and operations.</p>
      <?php if ($error): ?><div class="alert alert-error" role="alert"><?=escape($error)?></div><?php endif; ?>
      <form method="post" action="/admin/" autocomplete="on">
        <?=csrf_field()?><input type="hidden" name="action" value="login">
        <label>Username<input type="text" name="username" autocomplete="username" maxlength="64" required autofocus></label>
        <label>Password<input type="password" name="password" autocomplete="current-password" required></label>
        <button type="submit" class="primary full-width">Sign in securely</button>
      </form>
      <p class="login-note">HTTPS only · Protected sessions · No public registration</p>
    </main><?php
    render_footer();
}
function render_dashboard(array $user): void {
    $today = query_one('SELECT COUNT(*) AS n FROM admin_enquiries WHERE received_at >= ?', [inbox_utc_date('today')]);
    $messages = query_count('admin_enquiries');
    $consents = query_count('admin_consent_events');
    try { $redirects=count(redirect_inventory(redirect_read_root(redirect_webroot()))); } catch (\RuntimeException $e) { $redirects='—'; }
    $seo = query_count('admin_seo_overrides');
    $github = github_recent_runs();
    $failures = $github['connected'] ? count(array_filter($github['runs'], fn($run) => in_array($run['status'],['failure','timed_out','startup_failure'],true) && github_monitor_scope($run)!=='development')) : '—';
    $cards = [
        ['Messages today', (int)($today['n'] ?? 0), 'inbox','Local date'],
        ['All enquiries', $messages, 'inbox','From server-side form logging'],
        ['Consent events', $consents, 'consents','Recorded choices'],
        ['301 redirects', $redirects, 'redirects','Root server configuration'],
        ['SEO overrides', $seo, 'seo','Awaiting static export'],
        ['Main workflow failures', $failures, 'jobs', $github['connected'] ? 'Recent main runs; not site health' : 'Live monitor not connected'],
    ];
    ?><div class="notice-strip"><strong>Management workspace</strong><span> Data is shown only when its server-side source has been connected. No placeholder statistics are used.</span></div>
    <div class="stat-grid"><?php foreach ($cards as [$label,$count,$target,$note]): ?>
      <a class="stat-card" href="/admin/?page=<?=escape($target)?>"><span class="stat-label"><?=escape($label)?></span>
      <strong class="stat-value"><?=is_numeric($count) ? number_format((int)$count) : escape((string)$count)?></strong><span class="stat-note"><?=escape($note)?></span></a>
    <?php endforeach; ?></div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-heading"><h2>Recent enquiries</h2><a href="/admin/?page=inbox">View all</a></div>
      <?php $rows=query_all('SELECT id,subject,kind,received_at FROM admin_enquiries ORDER BY received_at DESC LIMIT 6');
      if (!$rows): ?><p class="empty-state">No enquiry records yet. Existing Brevo email delivery is separate and must be connected server-side.</p>
      <?php else: ?><div class="table-scroll"><table><thead><tr><th>Subject</th><th>Form</th><th>Received</th></tr></thead><tbody>
      <?php foreach ($rows as $row): ?><tr><td><a href="/admin/?page=inbox&amp;id=<?=(int)$row['id']?>"><?=escape($row['subject'])?></a></td><td><?=escape($row['kind'])?></td><td><?=escape(israel_time((string)$row['received_at']))?></td></tr><?php endforeach; ?>
      </tbody></table></div><?php endif; ?></section>
      <section class="panel"><div class="panel-heading"><h2>Operational health</h2><a href="/admin/?page=jobs">All workflows</a></div>
      <?php $rows=query_all('SELECT job_name,status,observed_at FROM admin_job_events ORDER BY observed_at DESC LIMIT 6');
      if (!$rows): ?><p class="empty-state">No workflow events have been connected. GitHub Actions is currently the source of record.</p>
      <?php else: ?><div class="activity-list"><?php foreach ($rows as $row): ?><div><span class="dot <?=$row['status']==='success'?'good':($row['status']==='failure'?'bad':'neutral')?>"></span><?=escape($row['job_name'])?><small><?=escape($row['status'])?> · <?=escape($row['observed_at'])?></small></div><?php endforeach; ?></div><?php endif; ?>
      </section>
    </div>
    <section class="panel"><div class="panel-heading"><h2>Integration status</h2></div>
    <div class="integration-grid">
      <div><strong>Messages archive</strong><p>Archive integration requires the reviewed PHP quote bridge. Email delivery is separate.</p><span class="status">Database ready</span></div>
      <div><strong>Consent ledger</strong><p>Database ready; public consent endpoint and privacy disclosure must be connected.</p><span class="status warn">Awaiting integration</span></div>
      <div><strong>SEO & redirects</strong><p>301 redirects are read from the root server configuration. SEO proposals still require a static deployment.</p></div>
      <div><strong>Backups & GitHub jobs</strong><p>Read-only deployment backups and optional fine-grained GitHub Actions monitoring.</p><span class="status warn"><?= $github['connected'] ? 'GitHub monitor connected' : 'Configure GitHub read token' ?></span></div>
    </div></section><?php
}
function inbox_message(mixed $rawId): ?array {
    $id=filter_var($rawId,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
    if (!$id) return null;
    $row=query_one('SELECT id,subject,body FROM admin_enquiries WHERE id = ?',[$id]);
    if (!$row) return null;
    return ['id'=>(int)$row['id'],'subject'=>(string)$row['subject'],'body'=>(string)$row['body']];
}

function render_inbox(array $user): void {
    // Legacy direct links keep working without duplicating submitted fields.
    $id=filter_var($_GET['id']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]])?:0;
    if ($id>0) {
        $r=inbox_message($id);
        ?><p><a href="<?=escape('/admin/?'.http_build_query(['page'=>'inbox']+inbox_filters($_GET)))?>">← Back to messages</a></p>
        <?php if (!$r): ?><p class="empty-state">Message not found.</p><?php return; endif; ?>
        <section class="panel">
          <div class="panel-heading"><h2><?=escape($r['subject'])?></h2></div>
          <h3>Original submitted message</h3>
          <pre class="message-body"><?=escape($r['body'])?></pre>
        </section><?php
        return;
    }

    $f = inbox_filters($_GET);
    [$filterSql, $params] = inbox_where($f);
    $count = (int)(query_one('SELECT COUNT(*) AS n FROM admin_enquiries'.$filterSql, $params)['n'] ?? 0);
    $pageNumber = min($f['p'], max(1, (int)ceil($count / $f['size'])));
    $offset = ($pageNumber - 1) * $f['size'];
    $rows = query_all('SELECT id,name,email,subject,kind,source_path,source_title,received_at FROM admin_enquiries'
        . $filterSql . ' ORDER BY ' . inbox_orders()[$f['sort']] . ' LIMIT ' . $f['size'] . ' OFFSET ' . $offset, $params);
    $nav = fn(int $page) => '/admin/?' . http_build_query(['page'=>'inbox','p'=>$page] + $f);
    $stats = query_one('SELECT COUNT(*) total, SUM(received_at >= ?) today, SUM(received_at >= ?) week, SUM(received_at >= ?) month FROM admin_enquiries',
        [inbox_utc_date('today'), inbox_utc_date('today -6 days'), inbox_utc_date('today -29 days')]) ?: [];
    $sources = query_all("SELECT source_path, MAX(source_title) AS title FROM admin_enquiries WHERE source_path IS NOT NULL AND source_path <> '' GROUP BY source_path ORDER BY source_path");
    $kinds = [''=>'All forms','contact'=>'Contact','transfer'=>'Transfer','driver'=>'Private driver','shore'=>'Shore excursion'];
    ?><div class="stat-grid compact">
      <?php foreach (['total'=>'Total messages','today'=>'Today','week'=>'Last 7 days','month'=>'Last 30 days'] as $key=>$label): ?>
      <div class="stat-card"><span class="stat-label"><?=escape($label)?></span><strong class="stat-value"><?=number_format((int)($stats[$key]??0))?></strong></div>
      <?php endforeach; ?>
      <?php if (($user['role']??'')==='owner'): $mode=turnstile_mode(); $ready=turnstile_ready(); ?>
      <form method="post" action="/admin/?page=inbox" class="inbox-spam-protection" aria-label="Turnstile spam protection">
        <?=csrf_field()?><input type="hidden" name="action" value="set_turnstile">
        <input type="hidden" name="enabled" value="<?=$mode==='off'?'true':'false'?>">
        <span class="turnstile-status" data-mode="<?=escape($mode)?>" title="<?=!$ready?'Setup incomplete':($mode==='on'?'Spam protection enabled':($mode==='off'?'Spam protection disabled':'Configuration unavailable'))?>"><span class="turnstile-status-dot" aria-hidden="true"></span><?=escape($mode==='on'?'Enabled':($mode==='off'?'Disabled':'Unavailable'))?><?=!$ready?' · Setup incomplete':''?></span>
        <button class="secondary" type="submit" <?=$mode==='off'&&!$ready?'disabled':''?>><span><?=$mode==='off'?'Enable Turnstile':'Disable Turnstile'?></span> <span>spam protection</span></button>
      </form>
      <?php endif; ?>
    </div>
    <?php render_inbox_statistics(); ?>
    <section class="panel inbox-panel">
      <div class="panel-heading"><h2>Incoming form messages</h2></div>
      <form method="get" action="/admin/" class="inbox-filters">
        <input type="hidden" name="page" value="inbox">
        <input type="hidden" name="size" value="<?=(int)$f['size']?>">
        <label>Search<input type="search" name="q" maxlength="100" placeholder="Name, email, message, phone or page" value="<?=escape($f['q'])?>"></label>
        <label>Form type<?php form_select('kind',$kinds,$f['kind']); ?></label>
        <label>Source page<select name="source"><option value="">All pages</option><?php foreach ($sources as $source): ?><option value="<?=escape($source['source_path'])?>" <?=$source['source_path']===$f['source']?'selected':''?>><?=escape($source['title'] ?: $source['source_path'])?></option><?php endforeach; ?></select></label>
        <label>From<input type="date" name="from" value="<?=escape($f['from'])?>"></label>
        <label>To<input type="date" name="to" value="<?=escape($f['to'])?>"></label>
        <label>Sort<?php form_select('sort',['newest'=>'Newest first','oldest'=>'Oldest first','name'=>'Sender A–Z','kind'=>'Form type','source'=>'Source page'],$f['sort']); ?></label>
        <div class="inbox-filter-actions">
          <button class="secondary" type="submit">Filter</button><a href="<?=escape('/admin/?'.http_build_query(['page'=>'inbox','size'=>$f['size']]))?>">Reset</a>
        </div>
      </form>
      <?php if (!$rows): ?>
        <p class="empty-state">No recorded messages match these filters. Historical emails are not imported automatically.</p>
      <?php else: ?>
        <?php if (can_delete_enquiry($user)): ?>
        <form method="post" action="/admin/?page=inbox" id="inbox-delete-form" data-delete-messages>
          <?=csrf_field()?><input type="hidden" name="action" value="delete_enquiries"><input type="hidden" name="confirmed" value="0">
        <?php endif; ?>
        <div class="table-scroll"><table><thead><tr>
          <?php if (can_delete_enquiry($user)): ?><th><input type="checkbox" data-select-messages aria-label="Select all messages on this page"></th><?php endif; ?>
          <th>Received</th><th>Sender</th><th>Form</th><th>Source page</th><th>Subject / details</th>
        </tr></thead><tbody>
        <?php foreach ($rows as $r): ?><tr>
          <?php if (can_delete_enquiry($user)): ?><td><input type="checkbox" name="ids[]" value="<?=(int)$r['id']?>" aria-label="Select message <?=(int)$r['id']?>"></td><?php endif; ?>
          <td><?=escape(israel_time((string)$r['received_at']))?></td>
          <td><strong><?=escape((string)$r['name'])?></strong><small class="message-subline"><?=escape((string)$r['email'])?></small></td>
          <td><?=escape($kinds[$r['kind']] ?? $r['kind'])?></td>
          <td><?=escape((string)($r['source_title'] ?: $r['source_path'] ?: 'Not recorded'))?><small class="message-subline"><?=escape((string)$r['source_path'])?></small></td>
          <td><a data-message-open="<?=(int)$r['id']?>" aria-haspopup="dialog" href="<?=escape('/admin/?'.http_build_query(['page'=>'inbox','id'=>(int)$r['id']]+$f))?>"><?=escape((string)$r['subject'])?></a></td>
        </tr><?php endforeach; ?>
        </tbody></table></div>
        <?php if (can_delete_enquiry($user)): ?></form><?php endif; ?>
      <?php endif; ?>
      <div class="inbox-list-footer">
        <div class="inbox-footer-actions">
          <?php if (can_delete_enquiry($user)): ?>
            <?php if ($rows): ?><button type="submit" form="inbox-delete-form" class="secondary danger" data-delete-selected>Delete selected</button><?php endif; ?>
            <form method="post" action="/admin/?page=inbox" class="inbox-export">
              <?=csrf_field()?><input type="hidden" name="action" value="export_enquiries">
              <?php foreach ($f as $key=>$value): if ($key==='p'||$key==='size') continue; ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape((string)$value)?>"><?php endforeach; ?>
              <button class="secondary" type="submit" title="All matching messages, not just this page. Contains personal information.">Export filtered CSV</button>
            </form>
          <?php endif; ?>
        </div>
        <div class="inbox-page-controls">
          <nav class="inbox-pager" aria-label="Message pages">
            <?php if ($pageNumber > 1): ?><a href="<?=escape($nav($pageNumber - 1))?>">← Previous</a><?php endif; ?>
            <span><?php if ($count): ?><?=($offset+1)?>–<?=($offset+count($rows))?> of <?=$count?><?php else: ?>0 messages<?php endif; ?></span>
            <?php if ($offset+count($rows)<$count): ?><a href="<?=escape($nav($pageNumber + 1))?>">Next →</a><?php endif; ?>
          </nav>
          <form method="get" action="/admin/" class="inbox-page-size">
            <input type="hidden" name="page" value="inbox">
            <?php foreach ($f as $key=>$value): if ($key==='p'||$key==='size') continue; ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape((string)$value)?>"><?php endforeach; ?>
            <label>Per page<?php form_select('size',['25'=>'25','50'=>'50','100'=>'100'],(string)$f['size']); ?></label>
            <button type="submit" class="secondary" aria-label="Apply messages per page">Go</button>
          </form>
        </div>
      </div>
    </section>
    <dialog class="inbox-message-dialog" id="inbox-message-dialog" aria-labelledby="inbox-message-title">
      <header class="inbox-dialog-header">
        <h2 id="inbox-message-title" data-message-title>Original submitted message</h2>
        <button type="button" class="inbox-dialog-close" data-message-close aria-label="Close message" autofocus>×</button>
      </header>
      <div class="inbox-dialog-content" aria-live="polite" aria-busy="false">
        <p class="muted" data-message-status hidden></p>
        <pre class="message-body" data-message-body hidden></pre>
      </div>
    </dialog><?php
}
function inbox_utc_date(string $local): string {
    return (new \DateTimeImmutable($local, new \DateTimeZone('Asia/Jerusalem')))
        ->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}
function inbox_orders(): array {
    return ['newest'=>'received_at DESC, id DESC','oldest'=>'received_at ASC, id ASC','name'=>'name ASC, id DESC','kind'=>'kind ASC, id DESC','source'=>'source_path ASC, id DESC'];
}
function inbox_filters(array $input): array {
    $str = static fn(string $key): string => is_string($input[$key] ?? null) ? trim($input[$key]) : (is_int($input[$key] ?? null)?(string)$input[$key]:'');
    $date = static function (string $s): string {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/D', $s)) return '';
        [$y,$m,$d] = array_map('intval', explode('-', $s));
        return $y>=1970 && $y<=2100 && checkdate($m,$d,$y) ? $s : '';
    };
    $kind=$str('kind'); $source=$str('source'); $sort=$str('sort');
    $size=filter_var($str('size'), FILTER_VALIDATE_INT);
    return ['q'=>function_exists('mb_substr')?mb_substr($str('q'),0,100,'UTF-8'):substr($str('q'),0,100),
        'kind'=>in_array($kind,['contact','transfer','driver','shore'],true)?$kind:'',
        'source'=>strlen($source)<=500 && preg_match('~^/(?!/)[A-Za-z0-9/_-]*$~D',$source)?$source:'',
        'from'=>$date($str('from')), 'to'=>$date($str('to')),
        'sort'=>array_key_exists($sort,inbox_orders())?$sort:'newest',
        'size'=>in_array($size,[25,50,100],true)?$size:25,
        'p'=>filter_var($str('p'),FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>100000]])?:1];
}
function inbox_where(array $f): array {
    $where=[]; $params=[];
    if ($f['kind']!=='') { $where[]='kind = ?'; $params[]=$f['kind']; }
    if ($f['source']!=='') { $where[]='source_path = ?'; $params[]=$f['source']; }
    if ($f['from']!=='') { $where[]='received_at >= ?'; $params[]=inbox_utc_date($f['from']); }
    if ($f['to']!=='') { $where[]='received_at < ?'; $params[]=inbox_utc_date($f['to'].' +1 day'); }
    if ($f['q']!=='') {
        $columns=['name','email','subject','body','source_path','source_title','request_id','CAST(payload_json AS CHAR)'];
        $where[]='('.implode(' OR ',array_map(static fn($c)=>$c." LIKE ? ESCAPE '!'", $columns)).')';
        $like='%'.str_replace(['!','%','_'],['!!','!%','!_'],$f['q']).'%';
        array_push($params,...array_fill(0,count($columns),$like));
    }
    return [$where?' WHERE '.implode(' AND ',$where):'', $params];
}
function inbox_statistics(): array {
    $today = new \DateTimeImmutable('today',new \DateTimeZone('Asia/Jerusalem'));
    $first=$today->modify('-29 days');
    $days=[]; $select=[]; $params=[];
    for($i=0;$i<30;$i++){
        $d=$first->modify("+$i days");
        $days[$i]=$d->format('Y-m-d');
        $select[]="SUM(received_at >= ? AND received_at < ?) AS d$i";
        $params[]=inbox_utc_date($days[$i]);
        $params[]=inbox_utc_date($d->modify('+1 day')->format('Y-m-d'));
    }
    $start=inbox_utc_date($first->format('Y-m-d'));
    $end=inbox_utc_date($today->modify('+1 day')->format('Y-m-d'));
    $window=' WHERE received_at >= ? AND received_at < ?';
    $row=query_one('SELECT '.implode(',',$select).' FROM admin_enquiries'.$window,array_merge($params,[$start,$end])) ?: [];
    $daily=[];
    foreach($days as $i=>$date) $daily[$date]=(int)($row['d'.$i]??0);
    $sources=query_all('SELECT source_path,MAX(source_title) title,COUNT(*) n FROM admin_enquiries'.$window." AND source_path IS NOT NULL AND source_path <> '' GROUP BY source_path ORDER BY n DESC,source_path LIMIT 10",[$start,$end]);
    return ['daily'=>$daily,'sources'=>$sources];
}
function render_inbox_statistics(): void {
    $s=inbox_statistics();
    $peak=max(1,...array_values($s['daily']));
    ?><details class="panel report-status inbox-statistics"><summary>Message statistics · Last 30 days</summary>
      <div class="report-charts inbox-statistics-grid">
        <section class="report-chart inbox-daily-chart"><h2>Messages per day</h2>
          <svg viewBox="0 0 600 145" role="img" aria-label="Daily message counts in the last 30 days">
            <path d="M 12 114 H 590" stroke="currentColor" stroke-opacity=".3" fill="none"/>
            <?php $i=0;foreach($s['daily'] as $date=>$n):$h=100*$n/$peak;$x=12+$i*19; ?>
              <rect x="<?=$x?>" y="<?=114-$h?>" width="14" height="<?=$h?>" fill="#3276aa"><title><?=escape($date)?>: <?=$n?></title></rect>
            <?php $i++; endforeach; ?>
            <text x="12" y="133"><?=escape(array_key_first($s['daily']))?></text><text x="590" y="133" text-anchor="end"><?=escape(array_key_last($s['daily']))?></text>
          </svg>
          <p class="inbox-chart-note">Deleted messages are excluded.</p>
        </section>
        <section class="report-chart inbox-top-sources"><h2>Top 10 source pages</h2>
          <?php if (!$s['sources']): ?><p class="muted">No source pages recorded.</p><?php else: ?>
            <div class="table-scroll"><table><thead><tr><th>Source page</th><th>Messages</th></tr></thead><tbody>
            <?php foreach($s['sources'] as $row): ?><tr><td><?=escape($row['title']?:$row['source_path'])?><small class="message-subline"><?=escape($row['source_path'])?></small></td><td><?=(int)$row['n']?></td></tr><?php endforeach; ?>
            </tbody></table></div>
          <?php endif; ?>
        </section>
      </div>
    </details><?php
}

function render_consents(): void {
    $stats=query_one('SELECT COUNT(*) AS total, SUM(analytics=1) AS analytics, SUM(external_content=1) AS external_content, SUM(marketing=1) AS marketing, SUM(advertising=1) AS advertising FROM admin_consent_events') ?: [];
    $rows=query_all('SELECT event_id,policy_version,analytics,external_content,marketing,advertising,source_path,recorded_at FROM admin_consent_events ORDER BY recorded_at DESC LIMIT 100');
    ?><div class="notice-strip"><strong>Privacy note</strong><span> The ledger stores category choices and timestamps, without visitor IP addresses or email. It is an event log, not proof of a visitor's identity.</span></div>
    <div class="stat-grid compact"><?php foreach(['total'=>'Recorded events','analytics'=>'Analytics accepted','external_content'=>'External content accepted','marketing'=>'Booking widgets accepted','advertising'=>'Advertising accepted'] as $key=>$label): ?><div class="stat-card"><span class="stat-label"><?=escape($label)?></span><strong class="stat-value"><?=number_format((int)($stats[$key]??0))?></strong></div><?php endforeach; ?></div>
    <section class="panel"><div class="panel-heading"><h2>Recent consent choices</h2><span class="small-muted">Last 100 events</span></div>
    <?php if (!$rows): ?><p class="empty-state">No events recorded. Consent is currently stored in visitors' browsers; server-side collection is not connected yet.</p>
    <?php else: ?><div class="table-scroll"><table><thead><tr><th>Date</th><th>Policy</th><th>Analytics</th><th>External</th><th>Booking</th><th>Advertising</th><th>Page</th></tr></thead><tbody>
    <?php foreach($rows as $r): ?><tr><td><?=escape($r['recorded_at'])?></td><td><?=escape($r['policy_version'])?></td><?php foreach(['analytics','external_content','marketing','advertising'] as $key): ?><td><?= (int)$r[$key]===1 ? 'Yes' : 'No' ?></td><?php endforeach; ?><td><?=escape($r['source_path'])?></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?></section><?php
}
function render_redirects(array $user): void {
    try { $data=redirect_read_root(redirect_webroot()); $rows=redirect_inventory($data); }
    catch (\RuntimeException $e) { ?><p class="empty-state"><?=escape($e->getMessage())?></p><?php return; }
    $ready=redirect_write_ready($data,redirect_webroot(),redirect_private());
    $ids=$ready?redirect_managed_ids(redirect_layout($data)):[];
    $canWrite=can_add_redirect($user)&&$ready;
    $q=is_string($_GET['q']??null)?substr(trim($_GET['q']),0,500):'';
    $sort=in_array($_GET['sort']??null,['source','target'],true)?$_GET['sort']:'';
    $dir=($_GET['dir']??null)==='desc'?'desc':'asc';
    $editing=null;
    $all=[];
    foreach ($rows as $r) {
        $row=redirect_display_row($r);
        $row['check_id']=redirect_row_id($r);
        $row['edit_id']=$canWrite?redirect_edit_id($r,$ids):null;
        if ($row['edit_id']!==null && ($_GET['edit']??null)===$row['edit_id']) $editing=$row;
        $all[]=$row;
    }
    $filtered=array_values(array_filter($all,fn($r)=>$q===''||stripos($r['source'],$q)!==false||stripos($r['target'],$q)!==false));
    if ($sort!=='') usort($filtered,fn($a,$b)=>($dir==='desc'?-1:1)*strnatcasecmp($a[$sort],$b[$sort]));
    $checkIds=array_column($all,'check_id');
    $sortLink=fn($key)=>'/admin/?'.http_build_query(['page'=>'redirects','q'=>$q,'sort'=>$key,'dir'=>$sort===$key&&$dir==='asc'?'desc':'asc']);
    ?>
    <?php if (can_add_redirect($user)): ?>
    <section class="panel"><h2><?=$editing?'Edit 301 redirect':'Add 301 redirect'?></h2>
      <?php if (!$ready): ?><p class="muted">Live writing requires a valid managed redirect block and writable server configuration. Existing rules are unchanged.</p><?php endif; ?>
      <form class="editor-form redirect-add-form" method="post" action="/admin/?page=redirects"><?=csrf_field()?><input type="hidden" name="action" value="<?=$editing?'edit_live_redirect':'add_live_redirect'?>">
        <?php if ($editing): ?><input type="hidden" name="rule_id" value="<?=escape($editing['edit_id'])?>"><?php endif; ?>
        <label>Source URL<input name="source_path" value="<?=escape($editing['source']??'')?>" placeholder="/old-guide/" maxlength="500" required <?=!$ready?'disabled':''?>></label>
        <label>Destination URL<input name="target_path" value="<?=escape($editing['target']??'')?>" placeholder="/travel-blog/new-guide/" list="site-pages" maxlength="500" required <?=!$ready?'disabled':''?>></label>
        <?php site_paths_datalist(); ?><button class="primary" type="submit" <?=!$ready?'disabled':''?>><?=$editing?'Save redirect':'Add redirect'?></button>
      </form><?php if ($editing): ?><p class="redirect-rule-note"><a href="/admin/?page=redirects">Cancel edit</a></p><?php endif; ?>
    </section>
    <?php endif; ?>
    <section class="panel"><div class="panel-heading"><h2>Server redirects</h2><span class="small-muted"><?=count($rows)?> rules</span></div>
      <div class="redirect-toolbar">
      <form method="get" action="/admin/" class="redirect-search"><input type="hidden" name="page" value="redirects"><input type="hidden" name="sort" value="<?=escape($sort)?>"><input type="hidden" name="dir" value="<?=escape($dir)?>"><input name="q" value="<?=escape($q)?>" placeholder="Search source or destination" aria-label="Search redirects" maxlength="500"><button class="secondary" type="submit">Search</button><?php if ($q!==''): ?><a href="/admin/?page=redirects">Clear</a><?php endif; ?></form>
      <form data-check-redirects data-ids="<?=escape(json_encode($checkIds,JSON_THROW_ON_ERROR))?>" method="post" action="/admin/?page=redirects"><?=csrf_field()?><button class="secondary" type="submit" <?=!$checkIds?'disabled':''?>>Check all redirects</button></form></div>
      <div data-redirect-report hidden aria-live="polite"><p data-redirect-summary class="redirect-check-summary"></p><ul data-redirect-issues class="redirect-issues"></ul></div>
      <?php if (!$filtered): ?><p class="empty-state">No matching redirects.</p>
      <?php else: ?><div class="table-scroll"><table><thead><tr><th aria-sort="<?=$sort==='source'?($dir==='asc'?'ascending':'descending'):'none'?>"><a href="<?=escape($sortLink('source'))?>">Source URL <?=$sort==='source'?($dir==='asc'?'↑':'↓'):'↕'?></a></th><th aria-sort="<?=$sort==='target'?($dir==='asc'?'ascending':'descending'):'none'?>"><a href="<?=escape($sortLink('target'))?>">Destination URL <?=$sort==='target'?($dir==='asc'?'↑':'↓'):'↕'?></a></th><th data-redirect-check-heading hidden>Check result</th><?php if ($canWrite): ?><th>Actions</th><?php endif; ?></tr></thead><tbody>
      <?php foreach ($filtered as $r): ?><tr><td><code><?=escape($r['source'])?></code><?php if ($r['exact']===null || $r['conditional']): ?><small class="redirect-rule-note"><?=escape($r['canonical']?'Domain canonicalization (all paths)':($r['conditional']?'Conditional / special rule':'Pattern / prefix rule'))?></small><?php endif; ?></td><td><code><?=escape($r['target'])?></code></td><td data-redirect-check-id="<?=escape($r['check_id'])?>" hidden></td>
      <?php if ($canWrite): ?><td><?php if ($r['edit_id']!==null): ?><div class="redirect-actions"><a href="/admin/?page=redirects&amp;edit=<?=escape($r['edit_id'])?>">Edit</a><form method="post" action="/admin/?page=redirects" data-delete-redirect data-source="<?=escape($r['source'])?>"><?=csrf_field()?><input type="hidden" name="action" value="delete_live_redirect"><input type="hidden" name="rule_id" value="<?=escape($r['edit_id'])?>"><input type="hidden" name="confirmed" value="0"><button class="text-danger" type="submit">Delete</button></form></div><?php else: ?><span class="small-muted">Protected</span><?php endif; ?></td><?php endif; ?></tr><?php endforeach; ?>
      </tbody></table></div><?php endif; ?>
      <p class="small-muted redirect-rule-note">Source: root .htaccess. Other pattern rules are shown as configured. Hosting or CDN redirects outside this file are not included. Checks sample each listed URL; the domain rule is tested on /airport-transfers/.</p>
    </section><?php
}
function render_seo_values(array $values): void {
    if (!$values) { ?><span class="small-muted">Not present</span><?php return; }
    foreach ($values as $value) {
        ?><div class="seo-value"><?=trim($value)===''?'<span class="small-muted">Empty</span>':escape($value)?></div><?php
    }
}
function render_seo_counted_values(array $values,string $key): void {
    if (!$values) { ?><span class="small-muted">Not present</span> <small class="seo-length" data-length-state="missing">0 chars</small><?php return; }
    foreach ($values as $value) {
        $state=seo_list_length_state($key,$value);
        $range=$key==='title'?'50–60':'120–160';
        ?><div class="seo-value"><?=trim($value)===''?'<span class="small-muted">Empty</span>':escape($value)?> <small class="seo-length" data-length-state="<?=escape($state)?>" title="Suggested <?=$range?> characters"><?=seo_preview_length($value)?> chars</small></div><?php
    }
}
function render_seo_preview_editor(array $user,string $root,string $path,array $metadata,array $inventory): void {
    $fields=seo_preview_fields($metadata);
    $images=seo_image_choices($root,$inventory,$metadata['og_image']);
    $currentImage=seo_existing_image_url($root,$metadata['og_image'][0]??'');
    $commit=seo_published_commit();
    $canPublish=seo_publish_allowed($user)&&seo_publish_token()!==''&&$commit!==null;
    $ambiguous=false;
    foreach (['title','description','og_title','og_description','og_image','robots'] as $key) if (count($metadata[$key])>1) $ambiguous=true;
    ?><div class="seo-preview-editor" data-seo-editor id="seo-edit">
      <div class="panel-heading"><h3>Edit SEO fields</h3><span class="small-muted"><?=$canPublish&&!$ambiguous?'GitHub publication':'Preview only'?></span></div>
      <p class="small-muted">Changes go live after validation and deployment.</p>
      <?php if (!$canPublish): ?><p class="small-muted"><?=!seo_publish_allowed($user)?'Only administrators may publish.':(seo_publish_token()===''?'Configure the private GitHub SEO write token to publish.':'A verified static deployment is required before publishing.')?></p><?php endif; ?>
      <?php if ($ambiguous): ?><p class="alert alert-error">Duplicate tags detected. The editor uses the first value; the complete published values are listed below.</p><?php endif; ?>
      <div class="seo-editor-layout">
        <form class="editor-form seo-editor-fields" method="post" action="/admin/?page=seo" data-seo-publish>
          <?=csrf_field()?><input type="hidden" name="action" value="publish_seo"><input type="hidden" name="page_path" value="<?=escape($path)?>"><input type="hidden" name="published_commit" value="<?=escape($commit??'')?>"><input type="hidden" name="baseline" value="<?=escape(seo_metadata_fingerprint($metadata))?>">
          <label>Meta title<input type="text" name="title" data-seo-field="title" data-seo-count-min="50" data-seo-count-max="60" value="<?=escape($fields['title'])?>"><small data-seo-counter="title"><?=seo_preview_length($fields['title'])?> characters · suggested 50–60</small></label>
          <label>Meta description<textarea name="description" data-seo-field="description" data-seo-count-min="120" data-seo-count-max="160" rows="4"><?=escape($fields['description'])?></textarea><small data-seo-counter="description"><?=seo_preview_length($fields['description'])?> characters · suggested 120–160</small></label>
          <label>Open Graph title<input type="text" name="og_title" data-seo-field="og_title" data-seo-count-min="0" data-seo-count-max="60" value="<?=escape($fields['og_title'])?>"><small data-seo-counter="og_title"><?=seo_preview_length($fields['og_title'])?> characters · suggested up to 60</small></label>
          <label>Open Graph description<textarea name="og_description" data-seo-field="og_description" data-seo-count-min="0" data-seo-count-max="160" rows="3"><?=escape($fields['og_description'])?></textarea><small data-seo-counter="og_description"><?=seo_preview_length($fields['og_description'])?> characters · suggested up to 160</small></label>
          <label>Open Graph image<select name="og_image" data-seo-field="og_image">
            <option value="" <?=$currentImage===null?'selected':''?>>Keep current image</option>
            <?php foreach ($images as $url=>$label): ?><option value="<?=escape($url)?>" <?=$url===$currentImage?'selected':''?>><?=escape($label)?></option><?php endforeach; ?>
          </select><small>Existing local images used in published Open Graph tags.</small></label>
          <label>Robots<input value="<?=escape($metadata['robots']?implode(' · ',$metadata['robots']):'Not present')?>" readonly><small>Protected: sitemap pages must remain indexable under the current publication policy.</small></label>
          <div class="seo-publish-actions"><button class="primary" type="submit" <?=$canPublish&&!$ambiguous?'':'disabled'?>>Save &amp; Publish</button><button class="secondary" type="button" data-seo-reset>Reset to published values</button> <button class="secondary" type="button" data-seo-dialog-close>Cancel</button></div>
        </form>
        <div class="seo-preview-column">
          <section class="seo-preview-card"><h4>Search result preview</h4><div class="seo-search-site">Israel Taxi &amp; Travel</div><div class="seo-preview-url"><?=escape(SEO_PUBLIC_ORIGIN.$path)?></div>
            <div class="seo-search-title" data-seo-preview="title"><?=escape($fields['title']?:'No title')?></div>
            <p class="seo-search-description" data-seo-preview="description"><?=escape($fields['description']?:'No description')?></p>
            <small>Illustrative only. Search engines may rewrite or truncate the title and description.</small></section>
          <section class="seo-preview-card"><h4>Social share preview</h4>
            <div class="seo-share-image" data-seo-image-wrap <?=$currentImage===null?'hidden':''?>>
              <img data-seo-image <?php if ($currentImage!==null): ?>src="<?=escape($currentImage)?>"<?php endif; ?> alt="Selected social share image" loading="lazy">
            </div>
            <div class="seo-share-content"><div class="seo-preview-url">www.israel-taxi.com</div><strong data-seo-preview="og_title"><?=escape($fields['og_title']?:'No Open Graph title')?></strong><p data-seo-preview="og_description"><?=escape($fields['og_description']?:'No Open Graph description')?></p></div>
            <small>Illustrative only. Social platforms can render cards differently.</small></section>
          <p class="small-muted">Character ranges are editorial guidance. Production validation limits descriptions to 160 characters and checks neutral wording, unique titles and other SEO invariants.</p>
        </div>
      </div>
    </div><?php
}

function render_seo_gsc_delta(?array $current,?array $previous,string $metric,bool $detail=false): void {
    $delta=seo_gsc_delta($current,$previous,$metric);
    if ($delta===null) return;
    $title='Previous: '.$delta['previous'].'; change: '.$delta['label'];
    ?><small class="seo-gsc-delta seo-gsc-delta-<?=escape($delta['state'])?>" title="<?=escape($title)?>"><?=escape($delta['label'])?></small><?php
    if ($detail): ?><small class="seo-gsc-previous">Previous: <?=escape($delta['previous'])?></small><?php endif;
}
function render_seo_queries(string $path,int $days,?string $property,?array $gsc): void {
    $snapshot=$property!==null?seo_query_cache_read(dirname(__DIR__),$days,$path,$property):null;
    [$from,$to]=$gsc!==null?[$gsc['from'],$gsc['to']]:seo_gsc_range($days,new \DateTimeImmutable('now'));
    $report=$snapshot!==null?seo_query_display($snapshot):null;
    ?><details class="seo-current-metadata seo-query-panel" data-seo-query-panel data-path="<?=escape($path)?>" data-days="<?=$days?>">
      <summary>Search queries<?php if ($report!==null): ?> (<?=count($report['rows'])?>)<?php endif; ?></summary>
      <div class="seo-query-toolbar">
        <small data-seo-query-period>Reporting period: <?=escape($from.' – '.$to)?></small>
        <?php if ($property!==null): ?><form method="post" action="/admin/?page=seo" data-seo-query-refresh><?=csrf_field()?><input type="hidden" name="action" value="refresh_seo_queries"><input type="hidden" name="page_path" value="<?=escape($path)?>"><input type="hidden" name="gsc_days" value="<?=$days?>"><button type="submit" class="secondary"><?= $report!==null?'Refresh queries':'Load search queries' ?></button></form><?php endif; ?>
      </div>
      <p class="small-muted" data-seo-query-status role="status" aria-live="polite"><?php if ($property===null): ?>Search Console is not enabled.<?php elseif ($report===null): ?>No saved search queries.<?php else: ?><?=escape($report['from'].' – '.$report['to'].' · Updated '.$report['updated'])?><?php if ($report['from']!==$from||$report['to']!==$to): ?> · Refresh needed<?php endif; ?><?php if ($report['limited']): ?> · Top 50 returned<?php endif; ?><?php endif; ?></p>
      <div class="seo-query-results" data-seo-query-results <?=empty($report['rows'])?'hidden':''?>><table class="seo-query-table"><thead><tr><th scope="col">Search query</th><th scope="col">Clicks</th><th scope="col">Impressions</th><th scope="col">CTR</th><th scope="col">Position</th></tr></thead><tbody data-seo-query-rows><?php foreach ($report['rows']??[] as $row): ?><tr><td><?=escape($row['query'])?></td><?php foreach (['clicks','impressions','ctr','position'] as $metric): ?><td><?=escape($row[$metric])?></td><?php endforeach; ?></tr><?php endforeach; ?></tbody></table></div>
      <p class="small-muted" data-seo-query-empty <?=($report!==null&&!$report['rows'])?'':'hidden'?>>No queries reported for this page and period.</p>
      <small>Top queries by clicks; Google may omit anonymized or low-volume queries.</small>
    </details><?php
}
function render_seo_link_details(?array $snapshot,string $path,?array $incoming,callable $nav): void {
    $results=seo_link_page_results($snapshot,$path);
    ?><details class="seo-current-metadata seo-link-detail"><summary>Internal links<?php if ($results!==null): ?> (<?=count($results['broken'])?> broken)<?php endif; ?></summary>
    <?php if ($incoming!==null&&$snapshot!==null): ?>
      <div class="seo-link-incoming"><strong>Incoming links</strong> · <?=number_format($incoming['count'])?> referring sitemap pages<?=$incoming['complete']?'':' (partial or stale scan)'?>
      <?php if ($incoming['orphan']): ?><span class="seo-note seo-note-warning">No incoming internal links found.</span><?php elseif (!$incoming['count']&&!$incoming['complete']): ?><small>Cannot determine absence of incoming links until a complete fresh scan is available.</small><?php elseif ($path==='/'&&!$incoming['count']): ?><small>Homepage excluded from orphan alerts.</small><?php endif; ?>
      <?php if ($incoming['sources']): ?><div class="seo-related-paths"><?php foreach ($incoming['sources'] as $source): ?><a href="<?=escape($nav(['inspect'=>$source]))?>"><?=escape($source)?></a><?php endforeach; ?></div><?php endif; ?>
      </div>
    <?php endif; ?>
    <?php if ($results===null): ?><p class="small-muted">No link scan available for this page and deployment.</p><?php else: ?>
      <p class="small-muted"><?=count($results['available'])?> available · <?=count($results['broken'])?> broken · <?=count($results['redirect'])?> redirected · <?=count($results['unverified'])?> unverified · <?=count($results['unchecked'])?> pending</p>
      <?php if ($snapshot['scanned_at']<time()-172800): ?><p class="small-muted">Scan is stale.</p><?php endif; ?>
      <?php if ($results['broken']||$results['redirect']||$results['unverified']||$results['unchecked']): ?><div class="table-scroll"><table class="seo-link-table"><thead><tr><th>Target path</th><th>Status</th><th>Checked (UTC)</th></tr></thead><tbody>
      <?php foreach (['broken'=>'Broken','redirect'=>'Redirected','unverified'=>'Unverified','unchecked'=>'Pending'] as $key=>$label): foreach ($results[$key] as $item): ?>
        <tr><td><?=escape($item['path'])?></td><td class="seo-link-<?=escape($key)?>"><?=escape($label)?><?=$item['code']?' · '.escape((string)$item['code']):''?></td><td><?=$item['checked_at']?escape(gmdate('Y-m-d H:i',$item['checked_at'])):'—'?></td></tr>
      <?php endforeach; endforeach; ?></tbody></table></div><?php endif; ?>
      <small>Static HTML page links; query strings, anchors, files and external sites excluded. Redirects are not followed.</small>
    <?php endif; ?></details><?php
}
function render_seo(array $user): void {
    if (($_GET['legacy']??null)==='1' || (is_string($_GET['edit']??null)&&$_GET['edit']!=='')) {
        ?><section class="panel"><div class="panel-heading"><h2>Saved legacy proposals</h2><a href="/admin/?page=seo">Back to website pages</a></div><?php render_seo_proposals(); ?></section><?php
        return;
    }
    $root=seo_webroot();$paths=[];$error=null;$pageError=null;$data=null;$selected=null;
    try { $paths=seo_sitemap_paths($root); }
    catch (\RuntimeException $e) { $error=$e->getMessage(); }
    $categories=seo_categories($paths);
    $showGsc=seo_gsc_allowed($user);$gscDays=seo_gsc_days($_GET['gsc_days']??28);$gsc=null;$gscProblem=null;$gscProperty=null;
    if ($showGsc) {
        try {
            $gscProperty=seo_gsc_property(dirname(__DIR__));
            if ($gscProperty!==null) $gsc=seo_gsc_cache_read(dirname(__DIR__),$gscDays,$gscProperty);
        } catch (\Throwable $e) { $gscProblem='Search Console reporting configuration is unavailable.'; }
    }
    $indexCache=$showGsc&&$gscProperty!==null?seo_index_cache_read(dirname(__DIR__)):null;
    $sitemapStatus=$showGsc&&$gscProperty!==null?seo_sitemap_status_cache_read(dirname(__DIR__),$gscProperty):null;
    $filters=seo_list_filters($_GET,$categories,$showGsc);
    if ($showGsc) $filters['index_status']=seo_index_filter($_GET['index_status']??null);
    $nav=static fn(array $changes=[])=>'/admin/?'.http_build_query(['page'=>'seo']+array_replace($filters,['gsc_days'=>$gscDays],$changes));
    $sortLink=static fn(string $key)=>$nav(['sort'=>$key,'dir'=>$filters['sort']===$key&&$filters['dir']==='asc'?'desc':'asc','p'=>1]);
    if ($error===null) {
        $inventory=seo_inventory($root,$paths);$counts=seo_inventory_counts($inventory);
        $linkSnapshot=seo_link_cache_read(dirname(__DIR__),$paths,seo_published_commit());
        $incomingLinks=seo_link_incoming($linkSnapshot,$paths);
        $inventory=seo_list_enrich($inventory,$linkSnapshot,$incomingLinks,$showGsc,$gsc,$indexCache);
        $list=seo_list_results($inventory,$filters);$filters['p']=$list['p'];
        $choice=$_GET['inspect']??null;
        if ($choice!==null) {
            $selected=is_string($choice)?$choice:'';
            try { $data=seo_published_page($root,$selected,$paths); }
            catch (\RuntimeException $e) { $pageError=$e->getMessage(); }
        }
    }
    if ($error!==null): ?><section class="panel"><h2>Published pages</h2><p class="empty-state"><?=escape($error)?></p></section><?php else: ?>
    <div class="stat-grid seo-stat-grid">
      <?php foreach ([['Total pages',$counts['total'],''],['Pages read',$counts['read'],''],['Missing metadata',$counts['missing'],''],['Noindex directives',$counts['noindex'],'HTML meta directives']] as [$label,$value,$note]): ?>
        <div class="stat-card"><span class="stat-label"><?=escape($label)?></span><strong class="stat-value"><?=number_format($value)?></strong><span class="stat-note"<?=$note===''?' hidden':''?>><?=escape($note)?></span></div>
      <?php endforeach; ?>
    </div>
    <?php if ($counts['unread']): ?><p class="alert alert-error" role="status"><?=number_format($counts['unread'])?> page(s) could not be read. Metadata counts cover only the pages successfully read.</p><?php endif; ?>
    <section class="panel seo-list-panel">
      <div class="panel-heading seo-list-heading"><h2>All website pages</h2><span class="small-muted"><?=number_format($counts['total'])?> sitemap URLs</span><a class="secondary seo-csv-export" href="<?=escape($nav(['export'=>'seo-pages-csv','p'=>1]))?>" title="Export all matching pages, including other table pages">Export CSV</a><?php if (query_count('admin_seo_overrides')>0): ?><a class="small-muted" href="/admin/?page=seo&amp;legacy=1">Saved legacy proposals</a><?php endif; ?></div>
      <div class="seo-table-toolbar">
        <?php if ($showGsc): ?><div class="seo-gsc-inline">
          <strong>Google Search Console</strong>
          <div class="seo-gsc-period" aria-label="Reporting period"><?php foreach ([7,28,90,365] as $days): ?><a class="<?=$days===$gscDays?'primary':'secondary'?>" href="<?=escape($nav(['gsc_days'=>$days,'p'=>1]))?>" <?=$days===$gscDays?'aria-current="true"':''?>>Last <?=$days?> days</a><?php endforeach; ?></div>
          <?php if ($gscProperty!==null): ?><form method="post" action="/admin/?page=seo"><?=csrf_field()?><input type="hidden" name="action" value="refresh_seo_gsc"><input type="hidden" name="gsc_days" value="<?=$gscDays?>"><button class="primary" type="submit">Refresh data</button></form><?php endif; ?>
          <?php [$gscFrom,$gscTo]=seo_gsc_range($gscDays,new \DateTimeImmutable('now')); ?>
          <?php if ($gscProblem!==null): ?><small role="status"><?=escape($gscProblem)?></small>
          <?php elseif ($gscProperty===null): ?><small>Search Console is not enabled.</small>
          <?php elseif ($gsc===null): ?><small title="<?=escape($gscFrom.' – '.$gscTo)?>">No saved report</small>
          <?php else: ?><small title="Updated <?=escape(gmdate('Y-m-d H:i',$gsc['fetched_at']))?> UTC; Pacific Time; missing rows are not zeros."><?=escape($gsc['from'])?> – <?=escape($gsc['to'])?> · <?=count(array_intersect_key($gsc['rows'],array_fill_keys($paths,true)))?> pages<?php if ($gsc['from']!==$gscFrom||$gsc['to']!==$gscTo): ?> · Refresh needed<?php endif; ?><?php if ($gsc['limited']||($gsc['previous']['limited']??false)): ?> · Row limit reached<?php endif; ?></small><?php if (isset($gsc['previous'])): ?><small class="seo-gsc-comparison" title="Compared with the immediately preceding equal-length period. Recent data may be incomplete.">vs. <?=escape($gsc['previous']['from'].' – '.$gsc['previous']['to'])?></small><?php else: ?><small class="seo-gsc-comparison">Comparison unavailable · Refresh data</small><?php endif; ?><?php endif; ?>
        </div>
        <div class="seo-sitemap-summary"><strong>Sitemap</strong> <?php $sitemapLabel=seo_sitemap_status_label($sitemapStatus); ?><span class="seo-sitemap-<?=escape($sitemapLabel['state'])?>"><?=escape($sitemapLabel['label'])?></span><?php if ($sitemapStatus!==null): ?><small title="Status refreshed <?=escape(gmdate('Y-m-d H:i',$sitemapStatus['fetched_at']))?> UTC; submitted URLs are not indexed URLs."><?=$sitemapStatus['submitted']!==null?number_format($sitemapStatus['submitted']).' submitted URLs':'Submitted count unavailable'?> · <?=number_format($sitemapStatus['errors'])?> errors · <?=number_format($sitemapStatus['warnings'])?> warnings<?php if ($sitemapStatus['last_downloaded']!==null): ?> · Last read: <?=escape(substr($sitemapStatus['last_downloaded'],0,10))?><?php endif; ?><?=$sitemapStatus['fetched_at']<time()-172800?' · Stale':''?></small><?php elseif ($gscProperty!==null): ?><small>Refresh data</small><?php endif; ?></div>
        <div class="seo-index-summary"><strong>Google index</strong> <?php $checked=count(array_intersect_key($indexCache['rows']??[],array_fill_keys($paths,true))); ?><small><?=$checked?> / <?=count($paths)?> checked<?php if ($checked): ?> · <?=count(array_filter($inventory,static fn($r)=>($r['index_status']??'')==='indexed'))?> indexed<?php endif; ?></small></div>
        <?php endif; ?>
        <details class="seo-audit-panel seo-advanced-checks">
          <summary>Advanced SEO checks</summary>
          <div class="seo-link-summary"><strong>Internal links</strong> <?php if ($linkSnapshot===null): ?><small>No scan for current deployment</small><?php else: $linkStates=array_count_values(array_map('ITH\\Admin\\seo_link_state',$linkSnapshot['targets'])); ?><small><?=count($linkSnapshot['sources'])?> / <?=count($paths)?> pages scanned · <?=$linkStates['broken']??0?> broken targets · <?=$linkStates['unchecked']??0?> pending · <?php if (($incomingLinks['/']['complete']??false)): ?><?=count(array_filter($incomingLinks,static fn($r)=>$r['orphan']))?> without incoming links<?php else: ?>Incoming-link coverage incomplete or stale<?php endif; ?> · <?=escape(gmdate('Y-m-d H:i',$linkSnapshot['scanned_at']))?> UTC<?=$linkSnapshot['scanned_at']<time()-172800?' · Stale':''?></small><?php endif; ?></div>
          <div class="seo-audit-controls">
            <form method="post" action="/admin/?page=seo" data-seo-audit data-paths="<?=escape(json_encode($paths,JSON_THROW_ON_ERROR))?>"><?=csrf_field()?><button class="primary" type="submit">Check SEO</button> <button type="button" class="secondary" data-seo-stop hidden>Stop</button></form>
            <small>HTTP, canonical, duplicate metadata, H1, Open Graph and Schema.</small>
          </div>
          <div data-seo-audit-report hidden>
            <p data-seo-audit-progress role="status" aria-live="polite"></p>
            <progress data-seo-audit-meter value="0" max="<?=count($paths)?>"></progress>
            <div class="seo-audit-summary" data-seo-audit-summary></div>
            <p class="small-muted" data-seo-audit-scope></p>
            <div class="seo-audit-filter"><label>Show results <select data-seo-audit-filter><option value="issues">Issues and incomplete checks</option><option value="error">Errors</option><option value="warning">Recommendations</option><option value="unchecked">Incomplete checks</option><option value="all">All checked pages</option></select></label></div>
            <div class="table-scroll"><table class="seo-audit-results"><thead><tr><th>Page URL</th><th>HTTP</th><th>Findings</th></tr></thead><tbody data-seo-audit-results></tbody></table></div>
            <p class="small-muted" data-seo-audit-empty hidden>No results match this filter.</p>
            <small>HTTP and HTML checks, not Google indexing or rich-result eligibility.</small>
          </div>
        </details>
      </div>
      <form class="seo-list-filters" method="get" action="/admin/">
        <input type="hidden" name="page" value="seo"><input type="hidden" name="gsc_days" value="<?=$gscDays?>"><input type="hidden" name="sort" value="<?=escape($filters['sort'])?>"><input type="hidden" name="dir" value="<?=escape($filters['dir'])?>">
        <label>Search<input name="q" value="<?=escape($filters['q'])?>" placeholder="URL, title or description" maxlength="200"></label>
        <label>Category<select name="category"><option value="">All categories</option><?php foreach ($categories as $key=>$label): ?><option value="<?=escape($key)?>" <?=$filters['category']===$key?'selected':''?>><?=escape($label)?></option><?php endforeach; ?></select></label>
        <label>SEO status<select name="status"><?php foreach (seo_list_status_options() as $key=>$label): ?><option value="<?=escape($key)?>" <?=$filters['status']===$key?'selected':''?>><?=escape($label)?></option><?php endforeach; ?></select></label>
        <?php if ($showGsc): ?><label>Index status<select name="index_status"><option value="">All index statuses</option><?php foreach (seo_index_labels() as $key=>$label): ?><option value="<?=escape($key)?>" <?=$filters['index_status']===$key?'selected':''?>><?=escape($label)?></option><?php endforeach; ?></select></label><?php endif; ?>
        <label>Rows per page<select name="size"><?php foreach ([25,50,100,200] as $size): ?><option value="<?=$size?>" <?=$filters['size']===$size?'selected':''?>><?=$size?></option><?php endforeach; ?></select></label>
        <div class="seo-filter-actions"><button type="submit" class="secondary">Apply</button><a href="/admin/?page=seo">Clear</a></div>
      </form>
      <?php if (!$list['rows']): ?><p class="empty-state">No matching pages.</p><?php else: ?><div class="seo-table-wrap"><table class="seo-pages-table <?=$showGsc?'seo-pages-gsc':''?>">
        <colgroup><col class="seo-col-path"><col class="seo-col-title"><col class="seo-col-description"><?php if ($showGsc): ?><col class="seo-col-clicks"><col class="seo-col-impressions"><col class="seo-col-ctr"><col class="seo-col-position"><col class="seo-col-index"><?php endif; ?><col class="seo-col-notes"><col class="seo-col-action"></colgroup>
        <thead><tr><?php foreach (['path'=>'Page URL','title'=>'Meta title','description'=>'Meta description']+($showGsc?['gsc_clicks'=>'Clicks','gsc_impressions'=>'Impressions','gsc_ctr'=>'CTR','gsc_position'=>'Avg. position']:[]) as $key=>$label): ?><th scope="col" aria-sort="<?=$filters['sort']===$key?($filters['dir']==='asc'?'ascending':'descending'):'none'?>"><a href="<?=escape($sortLink($key))?>" <?=str_starts_with($key,'gsc_')?'title="Search Console: dash means no reported value, not zero."':''?>><?=escape($label)?> <?=$filters['sort']===$key?($filters['dir']==='asc'?'↑':'↓'):'↕'?></a></th><?php endforeach; ?><?php if ($showGsc): ?><th scope="col" title="Stored Google URL Inspection result, not a live test">Index</th><?php endif; ?><th scope="col">Notes</th><th scope="col">Action</th></tr></thead>
        <tbody><?php foreach ($list['rows'] as $row):
            $notes=seo_list_notes($row);$severity=in_array('error',array_column($notes,'severity'),true)?'error':($notes?'warning':'ok');
            $editUrl=$nav(['p'=>$list['p'],'inspect'=>$row['path']]);
        ?>
          <tr class="seo-row-<?=$severity?>"><td data-label="Page URL"><a class="seo-path-link" data-seo-dialog-open href="<?=escape($editUrl)?>"><?=escape($row['path'])?></a><small class="seo-category-label"><?=escape(seo_category_label($row['category']))?></small></td>
          <td data-label="Meta title"><?php if ($row['error']===null) render_seo_counted_values($row['title'],'title'); else echo '—'; ?></td>
          <td data-label="Meta description"><?php if ($row['error']===null) render_seo_counted_values($row['description'],'description'); else echo '—'; ?></td>
          <?php if ($showGsc): foreach (['clicks'=>'Clicks','impressions'=>'Impressions','ctr'=>'CTR','position'=>'Avg. position'] as $metric=>$label): ?><td class="seo-gsc-number" data-label="<?=escape($label)?>"><?=escape(seo_gsc_format($row['gsc']??null,$metric))?><?php render_seo_gsc_delta($row['gsc']??null,$row['gsc_previous']??null,$metric); ?></td><?php endforeach; endif; ?>
          <?php if ($showGsc): $inspection=$row['index_inspection'];$indexStatus=$row['index_status']; ?><td data-label="Index"><a class="seo-index-state seo-index-<?=escape($indexStatus)?>" data-seo-dialog-open href="<?=escape($editUrl)?>" title="<?=escape($inspection!==null?($inspection['coverageState']??seo_index_labels()[$indexStatus]).' · checked '.gmdate('Y-m-d H:i',$inspection['checked_at']).' UTC':'No stored Google inspection')?>"><?=escape(seo_index_labels()[$indexStatus])?></a><?php if ($inspection!==null&&$inspection['checked_at']<time()-172800): ?><small class="seo-index-stale">Stale</small><?php endif; ?></td><?php endif; ?>
          <td data-label="Notes"><?php if (!$notes): ?><span class="small-muted">—</span><?php else: foreach ($notes as $note): ?><span class="seo-note seo-note-<?=escape($note['severity'])?>" title="<?=escape($note['message'])?>"><span aria-hidden="true">⚠</span> <?=escape($note['label'])?></span><?php endforeach; endif; ?><?php if ($row['error']!==null): ?><small><?=escape($row['error'])?></small><?php endif; ?></td>
          <td data-label="Action"><a class="seo-edit-link" data-seo-dialog-open href="<?=escape($editUrl)?>"><?=$row['error']===null?'Edit':'View'?></a></td></tr>
        <?php endforeach; ?></tbody>
      </table></div><?php endif; ?>
      <div class="seo-list-footer"><span class="small-muted">Showing <?=number_format($list['from'])?>–<?=number_format($list['to'])?> of <?=number_format($list['total'])?> pages</span>
        <div class="seo-page-controls" aria-label="SEO table pagination">
        <?php if ($list['p']>1): ?><a class="secondary" href="<?=escape($nav(['p'=>1]))?>">First</a><a class="secondary" href="<?=escape($nav(['p'=>$list['p']-1]))?>">Previous</a><?php endif; ?>
        <span class="small-muted">Page <?=$list['p']?> of <?=$list['pages']?></span>
        <?php if ($list['p']<$list['pages']): ?><a class="secondary" href="<?=escape($nav(['p'=>$list['p']+1]))?>">Next</a><a class="secondary" href="<?=escape($nav(['p'=>$list['pages']]))?>">Last</a><?php endif; ?>
        </div>
      </div>
    </section>
    <?php if ($selected!==null): ?><dialog class="seo-edit-dialog" id="seo-details" open aria-labelledby="seo-dialog-title">
      <header class="seo-dialog-header"><div><h2 id="seo-dialog-title">Page SEO details</h2><small><?=escape($selected)?></small></div><a class="seo-dialog-close" data-seo-dialog-close href="<?=escape($nav(['p'=>$list['p']]))?>" aria-label="Close details">×</a></header>
      <div class="seo-dialog-content">
      <?php if ($pageError): ?><p class="empty-state"><?=escape($pageError)?></p><?php endif; ?>
      <?php if ($data!==null): ?>
      <?php if ($showGsc): ?><div class="seo-gsc-detail"><h3>Search performance</h3><div class="seo-gsc-detail-grid"><?php foreach (['clicks'=>'Clicks','impressions'=>'Impressions','ctr'=>'CTR','position'=>'Avg. position'] as $key=>$label): ?><div><small><?=escape($label)?></small><strong><?=escape(seo_gsc_format($gsc['rows'][$selected]??null,$key))?></strong><?php render_seo_gsc_delta($gsc['rows'][$selected]??null,$gsc['previous']['rows'][$selected]??null,$key,true); ?></div><?php endforeach; ?></div><p class="small-muted"><?=$gsc!==null?escape($gsc['from'].' – '.$gsc['to']):'No saved page report'?><?php if (isset($gsc['previous'])): ?> · vs. <?=escape($gsc['previous']['from'].' – '.$gsc['previous']['to'])?><?php endif; ?></p></div><?php endif; ?>
      <?php if ($showGsc): $inspection=$indexCache['rows'][$selected]??null;$indexStatus=seo_index_status($inspection); ?>
      <details class="seo-current-metadata seo-index-detail"><summary>Google index: <span class="seo-index-state seo-index-<?=escape($indexStatus)?>"><?=escape(seo_index_labels()[$indexStatus])?></span></summary>
        <?php if ($inspection!==null): ?><dl class="detail-grid"><?php foreach (['coverageState'=>'Coverage reason','lastCrawlTime'=>'Last Google crawl','googleCanonical'=>'Google canonical','userCanonical'=>'Declared canonical','robotsTxtState'=>'Robots.txt','indexingState'=>'Indexing directive','pageFetchState'=>'Page fetch','crawledAs'=>'Crawler'] as $key=>$label): ?><div><dt><?=escape($label)?></dt><dd><?=escape($inspection[$key]??'—')?></dd></div><?php endforeach; ?><div><dt>Last checked (UTC)</dt><dd><?=escape(gmdate('Y-m-d H:i',$inspection['checked_at']))?></dd></div></dl><?php else: ?><p class="small-muted">No saved Google inspection.</p><?php endif; ?>
        <?php if ($gscProperty!==null): ?><form method="post" action="/admin/?page=seo"><?=csrf_field()?><input type="hidden" name="action" value="refresh_seo_index"><input type="hidden" name="page_path" value="<?=escape($selected)?>"><input type="hidden" name="gsc_days" value="<?=$gscDays?>"><button type="submit" class="secondary">Refresh index status</button></form><?php endif; ?>
        <small>Google's stored index result, not a live URL test.</small>
      </details><?php endif; ?>
      <?php if ($showGsc) render_seo_queries($selected,$gscDays,$gscProperty,$gsc); ?>
      <?php render_seo_preview_editor($user,$root,$selected,$data,$inventory); ?>
      <?php render_seo_link_details($linkSnapshot,$selected,$incomingLinks[$selected]??null,$nav); ?>
      <?php foreach ($inventory as $selectedRow): if ($selectedRow['path']!==$selected) continue; $pageNotes=seo_list_notes($selectedRow); if ($pageNotes): ?>
      <details class="seo-current-metadata"><summary>SEO notes (<?=count($pageNotes)?>)</summary><ul class="seo-audit-findings"><?php foreach ($pageNotes as $note): ?><li data-severity="<?=escape($note['severity'])?>"><?=escape($note['message'])?><?php if (!empty($note['related_paths'])): ?><div class="seo-related-paths"><?php foreach ($note['related_paths'] as $related): ?><a href="<?=escape($nav(['inspect'=>$related]))?>"><?=escape($related)?></a><?php endforeach; ?></div><?php endif; ?></li><?php endforeach; ?></ul></details>
      <?php endif; break; endforeach; ?>
      <details class="seo-current-metadata"><summary>Current page metadata</summary><div class="panel-heading seo-page-heading"><h3>Published fields</h3><a href="<?=escape(SEO_PUBLIC_ORIGIN.$selected)?>" target="_blank" rel="noopener noreferrer">Open page ↗</a></div>
      <div class="table-scroll"><table class="seo-inventory-table"><tbody>
      <?php foreach (['Page URL'=>[$selected],'Meta title'=>$data['title'],'Meta description'=>$data['description'],'Canonical URL'=>$data['canonical'],'Robots'=>$data['robots'],'Googlebot'=>$data['googlebot'],'H1'=>$data['h1'],'Open Graph title'=>$data['og_title'],'Open Graph description'=>$data['og_description'],'Open Graph image'=>$data['og_image'],'Open Graph URL'=>$data['og_url'],'Open Graph type'=>$data['og_type'],'Twitter card'=>$data['twitter_card'],'Schema types'=>$data['schema_types']] as $label=>$values): ?>
        <tr><th scope="row"><?=escape($label)?></th><td><?php render_seo_values($values); ?></td></tr>
      <?php endforeach; ?>
      <tr><th scope="row">JSON-LD</th><td><?=count($data['schema_types'])?> distinct types · <?=$data['schema_count']?> script(s)<?php if ($data['schema_invalid']): ?> · <?=$data['schema_invalid']?> invalid JSON<?php endif; ?></td></tr>
      <tr><th scope="row">Sitemap</th><td>Listed</td></tr>
      </tbody></table></div>
      </details>
      <?php endif; ?>
      </div>
    </dialog><?php endif; ?><?php endif; ?><?php
}

function render_seo_proposals(): void {
    $rows=query_all('SELECT * FROM admin_seo_overrides ORDER BY updated_at DESC LIMIT 200');
    $choice = $_GET['edit'] ?? '';
    $editing = is_string($choice) ? query_one('SELECT * FROM admin_seo_overrides WHERE page_path = ?', [$choice]) : null;
    ?><div class="notice-strip"><strong>Static SEO publishing</strong><span> Page changes are proposals until approved JSON is integrated into the static build. Current live meta tags are not overridden from this database.</span></div>
    <section class="panel"><h2><?= $editing ? 'Edit page SEO' : 'Page SEO fields' ?></h2><form method="post" class="editor-form seo-grid"><?=csrf_field()?><input type="hidden" name="action" value="seo">
    <label>Page path<input name="page_path" list="site-pages" maxlength="500" placeholder="/travel-blog/uber-in-israel/" value="<?=escape($editing['page_path'] ?? '')?>" required></label>
    <label>Meta title<input name="meta_title" maxlength="140" value="<?=escape($editing['meta_title'] ?? '')?>" required></label>
    <label class="wide">Meta description<textarea name="meta_description" maxlength="330" rows="3" required><?=escape($editing['meta_description'] ?? '')?></textarea></label>
    <label>Open Graph title (optional)<input name="og_title" maxlength="140" value="<?=escape($editing['og_title'] ?? '')?>"></label>
    <label>Open Graph description (optional)<input name="og_description" maxlength="330" value="<?=escape($editing['og_description'] ?? '')?>"></label>
    <label>Robots<?php form_select('robots',['index,follow'=>'Index, follow','noindex,follow'=>'Noindex, follow','noindex,nofollow'=>'Noindex, nofollow'],(string)($editing['robots']??'index,follow'));?></label>
    <label>Approval<?php form_select('state',['draft'=>'Draft','approved'=>'Approved for export'],(string)($editing['state']??'draft'));?></label>
    <div><?php site_paths_datalist(); ?><button class="primary" type="submit">Save SEO fields</button></div></form></section>
    <section class="panel"><div class="panel-heading"><h2>Managed SEO changes</h2><a href="/admin/?export=seo">Download approved JSON</a></div>
    <?php if(!$rows): ?><p class="empty-state">No SEO overrides. The site's existing React metadata remains the source of truth.</p><?php else: ?><div class="table-scroll"><table><thead><tr><th>Page</th><th>Meta title</th><th>Robots</th><th>State</th><th></th></tr></thead><tbody><?php foreach($rows as $r): ?><tr><td><code><?=escape($r['page_path'])?></code></td><td><?=escape($r['meta_title'])?></td><td><?=escape($r['robots'])?></td><td><span class="status"><?=escape($r['state'])?></span></td><td><a href="/admin/?page=seo&amp;edit=<?=escape(rawurlencode($r['page_path']))?>">Edit</a><form class="inline-form" method="post"><?=csrf_field()?><input type="hidden" name="action" value="delete_seo"><input type="hidden" name="page_path" value="<?=escape($r['page_path'])?>"><button class="text-danger" type="submit">Remove</button></form></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?></section><?php
}
function render_github_monitor(array $github,array $query): void {
    $scopeLabels=['development'=>'Development','deployment'=>'Deployment workflow','main_validation'=>'Main validation','maintenance'=>'Maintenance / other'];
    $f=github_monitor_filters($query);
    $available=$github['connected']||$github['stale'];
    ?><section class="panel"><div class="panel-heading"><h2>GitHub Actions</h2><a href="https://github.com/Yeruham81/Israel-Travel-Hub/actions" target="_blank" rel="noopener noreferrer">Open GitHub ↗</a></div>
    <?php if(!$available): ?><p class="empty-state"><?=escape($github['message'])?> No workflow health inferred.</p><?php else: ?>
    <p class="small-muted"><?=escape($github['stale']?$github['message']:'Connected · Cached for 2 minutes')?> · Last fetched <?=escape(job_time($github['fetched_at']))?></p>
    <h3>Key workflows</h3><div class="table-scroll"><table class="job-health-table"><thead><tr><th>Workflow</th><th>Latest run</th><th>Branch</th><th>Result</th><th>Duration (approx.)</th><th>Last confirmed deployment</th></tr></thead><tbody>
    <?php foreach(github_monitor_catalog() as $file=>$spec): $g=$github['groups'][$file]??[];$r=$g['latest']??null;$confirmed=$g['confirmed']??null; ?>
    <tr><td><?=escape($spec['name'])?><?php if($spec['main']): ?><br><small>Main branch</small><?php endif; ?></td>
    <td><?php if($r): ?><a href="<?=escape($r['url'])?>" target="_blank" rel="noopener noreferrer"><?=escape(israel_time($r['created_at']))?> ↗</a><?php else: ?><?=!empty($g['available'])?'No recent runs':'Unavailable'?><?php endif; ?></td>
    <td><?=escape($r['branch']??'—')?></td><td><span class="job-state job-state-<?=escape($github['stale']?'unknown':github_monitor_color($r['status']??'unknown'))?>"><?=escape($r?github_monitor_result_label($r['status']):'Unknown')?></span></td><td><?=isset($r['duration'])?(int)$r['duration'].' s':'—'?></td>
    <td><?php if($spec['type']!=='deployment'): ?>—<?php elseif($confirmed): ?><a href="<?=escape($confirmed['url'])?>" target="_blank" rel="noopener noreferrer"><?=escape(israel_time($confirmed['updated_at']??$confirmed['created_at']))?> ↗</a><?php else: ?>Not verified in recent runs<?php endif; ?></td></tr>
    <?php endforeach; ?></tbody></table></div>
    <p class="small-muted">A successful workflow is not necessarily a deployment. Confirmation requires the actual upload or deployment marker step; recent candidates only.</p>
    <div class="panel-heading"><h3>Recent runs</h3><a class="secondary" href="<?=escape('/admin/?'.http_build_query(['page'=>'jobs','export'=>'github-csv']+$f))?>">Export CSV</a></div>
    <?php
    $branches=[''=>'All branches'];$statuses=[''=>'All results'];$events=[''=>'All triggers'];
    foreach($github['runs'] as $r) { if($r['branch']!=='') $branches[$r['branch']]=$r['branch'];$statuses[$r['status']]=github_monitor_result_label($r['status']);$events[$r['event']]=github_monitor_result_label($r['event']); }
    $matches=github_monitor_matches($github['runs'],$f);$total=count($matches);$pages=max(1,(int)ceil($total/$f['gh_size']));$f['gh_p']=min($pages,$f['gh_p']);$offset=($f['gh_p']-1)*$f['gh_size'];
    $link=static fn($p)=>'/admin/?'.http_build_query(['page'=>'jobs']+array_replace($f,['gh_p'=>$p]));
    ?><form method="get" action="/admin/" class="audit-filters"><input type="hidden" name="page" value="jobs">
    <label>Search<input name="gh_q" maxlength="120" value="<?=escape($f['gh_q'])?>" placeholder="Workflow or branch"></label>
    <label>Branch<?php form_select('gh_branch',$branches,$f['gh_branch']); ?></label><label>Result<?php form_select('gh_status',$statuses,$f['gh_status']); ?></label>
    <label>Scope<?php form_select('gh_scope',[''=>'All scopes']+$scopeLabels,$f['gh_scope']); ?></label><label>Trigger<?php form_select('gh_event',$events,$f['gh_event']); ?></label>
    <label>From<input type="date" name="gh_from" value="<?=escape($f['gh_from'])?>"></label><label>To<input type="date" name="gh_to" value="<?=escape($f['gh_to'])?>"></label>
    <label>Per page<?php form_select('gh_size',['25'=>'25','50'=>'50','100'=>'100'],(string)$f['gh_size']); ?></label><button type="submit" class="secondary">Filter</button><a href="/admin/?page=jobs">Reset</a></form>
    <div class="table-scroll"><table class="job-health-table"><thead><tr><th>Created</th><th>Workflow</th><th>Branch</th><th>Scope</th><th>Trigger</th><th>Result</th><th>Duration (approx.)</th><th>Run</th></tr></thead><tbody>
    <?php foreach(array_slice($matches,$offset,$f['gh_size']) as $r): ?><tr><td><?=escape(israel_time($r['created_at']))?></td><td><?=escape($r['name'])?></td><td><?=escape($r['branch'])?></td><td><?=escape($scopeLabels[github_monitor_scope($r)])?></td><td><?=escape(github_monitor_result_label($r['event']))?></td><td><span class="job-state job-state-<?=escape($github['stale']?'unknown':github_monitor_color($r['status']))?>"><?=escape(github_monitor_result_label($r['status']))?></span></td><td><?=isset($r['duration'])?(int)$r['duration'].' s':'—'?></td><td><a href="<?=escape($r['url'])?>" target="_blank" rel="noopener noreferrer">View ↗</a></td></tr><?php endforeach; ?></tbody></table></div>
    <?php if(!$total): ?><p class="empty-state">No matching recent runs.</p><?php endif; ?>
    <div class="audit-pagination"><span class="small-muted">Showing <?=$total?$offset+1:0?>–<?=min($total,$offset+$f['gh_size'])?> of <?=$total?> matching runs (latest <?=count($github['runs'])?> available)</span><div><?php if($f['gh_p']>1): ?><a href="<?=escape($link($f['gh_p']-1))?>">Previous</a><?php endif; ?><span><?=$f['gh_p']?> of <?=$pages?></span><?php if($f['gh_p']<$pages): ?><a href="<?=escape($link($f['gh_p']+1))?>">Next</a><?php endif; ?></div></div>
    <?php endif; ?></section><?php
}
function render_job_health_table(array $rows): void {
    ?><div class="table-scroll"><table class="job-health-table"><thead><tr><th>Task</th><th>Frequency</th><th>Last run</th><th>Last success</th><th>Duration</th><th>Status</th><th>Details</th></tr></thead><tbody>
    <?php foreach($rows as $r): $last=$r['last']; ?><tr><td><?=escape($r['label'])?></td><td><?=escape($r['frequency'])?></td><td><?=escape(job_time($last['started']??null))?></td><td><?=escape(job_time($r['last_success']))?></td><td><?=isset($last['duration'])?(int)$last['duration'].' s':'—'?></td><td><span class="job-state job-state-<?=escape($r['status'])?>"><?=escape(job_status_label($r['status']))?></span></td><td><?=escape($r['note'])?><?php if(!empty($last['metrics'])): ?><br><small><?=escape(job_metrics_text($last['metrics']))?></small><?php endif; ?></td></tr><?php endforeach; ?></tbody></table></div><?php
}
function render_jobs(array $user): void {
    require_once __DIR__.'/JobMonitor.php';
    $now=time();$local=job_local_status($now);
    $providers=$user['role']==='owner'?job_provider_status($now,dirname(__DIR__)):null;
    $summary=array_fill_keys(['healthy','warning','failed','running','not_configured','unknown'],0);
    foreach($local as $r) $summary[$r['status']]++;
    ?><div class="stat-grid account-stats"><?php foreach([['Monitored scheduled tasks',count($local)],['Healthy',$summary['healthy']],['Warnings',$summary['warning']],['Failed',$summary['failed']]] as [$label,$number]): ?><div class="stat-card"><span class="stat-label"><?=escape($label)?></span><strong class="stat-value"><?=(int)$number?></strong></div><?php endforeach; ?></div>
    <section class="panel"><div class="panel-heading"><h2>Scheduled tasks</h2></div><p class="small-muted">Cadence reflects expected configuration. No successful run is inferred from a schedule or from an old cache. <?=($summary['running']+$summary['not_configured']+$summary['unknown'])?> running, disabled or unknown.</p>
    <?php render_job_health_table($local); ?></section>
    <?php if($providers!==null): ?><section class="panel"><div class="panel-heading"><h2>Recent reporting by source</h2></div><p class="small-muted">Collection history for today and yesterday in each provider's reporting time zone, including manual refreshes. Historical imports do not establish recent-report freshness.</p>
    <?php if($providers['rows']): render_job_health_table($providers['rows']); else: ?><p class="empty-state"><?=escape($providers['message'])?></p><?php endif; ?></section><?php endif;
    $github=github_recent_runs();
    require_once __DIR__.'/FareMonitor.php';
    $fare=fare_monitor_summary($github,$now);
    ?><section class="panel" id="fare-publication"><div class="panel-heading"><h2>Fare publication</h2><span class="job-state job-state-<?=escape($fare['status'])?>"><?=escape(job_status_label($fare['status']))?></span></div>
    <p><?=escape($fare['note'])?></p><p class="small-muted">Based on verified origin fares and available MAIN validation results. Pending changes are flagged after 30 minutes; missing evidence is not proof of failure. <?php if(role_allows((string)$user['role'],'pricing')): ?><a href="/admin/?page=pricing">View Fares</a><?php endif; ?></p></section><?php
    render_github_monitor($github,$_GET);
    render_technical_logs($user);
    render_task_history($user);
    if($user['role']==='owner') { require_once __DIR__.'/NotificationViews.php';render_notification_settings($user); }
}
function render_technical_logs(array $user): void {
    render_log_history($user,'incidents');
}
function render_task_history(array $user): void {
    render_log_history($user,'tasks');
}
function render_log_history(array $user,string $type): void {
    require_once __DIR__.'/LogHistory.php';
    $incident=$type==='incidents';$prefix=$incident?'tl_':'th_';$now=time();
    $f=log_history_filters($_GET,$prefix,$now);
    $report=log_history_report($user,$type,$f,$now);$rows=$report['rows'];$total=count($rows);
    $pages=max(1,(int)ceil($total/$f['size']));$f['p']=min($f['p'],$pages);$offset=($f['p']-1)*$f['size'];
    $anchor=$incident?'technical-logs':'task-history';
    // Independent filters; preserve only recognized fields from the other history.
    $other=log_history_query(log_history_filters($_GET,$incident?'th_':'tl_',$now),$incident?'th_':'tl_');
    $other+=github_monitor_filters($_GET);
    $url=static fn(array $extra=[])=>'/admin/?'.http_build_query(['page'=>'jobs']+array_replace($other,log_history_query($f,$prefix),$extra)).'#'.$anchor;
    $selected=is_string($_GET[$prefix.'detail']??null)?$_GET[$prefix.'detail']:'';
    $detail=null;foreach($rows as $row) if($row['key']===$selected) {$detail=$row;break;}
    ?><section class="panel" id="<?=escape($anchor)?>"><div class="panel-heading"><h2><?=$incident?'Technical logs':'Task execution history'?></h2><a class="secondary" href="<?=escape($url(['export'=>$incident?'technical-csv':'tasks-csv']))?>">Export CSV</a></div>
    <p class="small-muted"><?=$incident?'Daily incident groups. Task and provider records may describe the same underlying fault.':'Structured task outcomes, including failed, partial and manual runs.'?> Date filters use UTC calendar dates; times are displayed in local time.</p>
    <form method="get" action="/admin/#<?=escape($anchor)?>" class="audit-filters"><input type="hidden" name="page" value="jobs">
    <?php foreach($other as $key=>$value): ?><input type="hidden" name="<?=escape($key)?>" value="<?=escape((string)$value)?>"><?php endforeach; ?>
    <label>Search<input name="<?=$prefix?>q" maxlength="120" value="<?=escape($f['q'])?>" placeholder="Component or description"></label>
    <label>From<input type="date" name="<?=$prefix?>from" value="<?=escape($f['from'])?>"></label>
    <label>To<input type="date" name="<?=$prefix?>to" value="<?=escape($f['to'])?>"></label>
    <label><?=$incident?'Component':'Task'?><?php form_select($prefix.'component',$report['options']['component']??[''=>'All'],$f['component']); ?></label>
    <label><?=$incident?'Severity':'Result'?><?php form_select($prefix.'status',$report['options']['status']??[''=>'All'],$f['status']); ?></label>
    <label><?=$incident?'Source':'Mode'?><?php form_select($prefix.'source',$report['options']['source']??[''=>'All'],$f['source']); ?></label>
    <label>Order<?php form_select($prefix.'dir',['desc'=>'Newest first','asc'=>'Oldest first'],$f['dir']); ?></label>
    <label>Per page<?php form_select($prefix.'size',['25'=>'25','50'=>'50','100'=>'100'],(string)$f['size']); ?></label>
    <button type="submit" class="secondary">Filter</button><a href="<?=escape('/admin/?'.http_build_query(['page'=>'jobs']+$other).'#'.$anchor)?>">Reset</a>
    <a href="<?=escape($url([$prefix.'from'=>'',$prefix.'to'=>'',$prefix.'p'=>1]))?>">All retained dates</a></form>
    <?php foreach($report['warnings'] as $warning): ?><p class="empty-state"><?=escape($warning)?></p><?php endforeach; ?>
    <div class="table-scroll"><table class="job-health-table"><thead><tr><th><?=$incident?'Last observed':'Started'?></th><th><?=$incident?'Component':'Task'?></th><th><?=$incident?'Severity':'Result'?></th><th><?=$incident?'Source':'Mode'?></th><th><?=$incident?'Occurrences':'Duration'?></th><th>Details</th></tr></thead><tbody>
    <?php foreach(array_slice($rows,$offset,$f['size']) as $r):
        $color=match($r['status']){'error','failure'=>'failed','warning','partial','skipped','busy'=>'warning','success'=>'healthy','running'=>'running',default=>'unknown'}; ?>
        <tr><td><?=escape(job_time($r['last']))?></td><td><?=escape($r['component'])?></td><td><span class="job-state job-state-<?=$color?>"><?=escape(ucfirst($r['status']))?></span></td><td><?=escape(ucfirst($r['source']))?></td>
        <td><?=$incident?number_format((int)$r['count']):(isset($r['duration'])?(int)$r['duration'].' s':'—')?></td>
        <td><a href="<?=escape($url([$prefix.'detail'=>$r['key']]))?>">View</a></td></tr><?php endforeach; ?>
    </tbody></table></div>
    <?php if(!$rows): ?><p class="empty-state">No matching records in available history.</p><?php endif; ?>
    <div class="audit-pagination"><span class="small-muted">Showing <?=$total?$offset+1:0?>–<?=min($offset+$f['size'],$total)?> of <?=$total?> records</span><div>
    <?php if($f['p']>1): ?><a href="<?=escape($url([$prefix.'p'=>$f['p']-1]))?>">Previous</a><?php endif; ?><span><?=$f['p']?> of <?=$pages?></span>
    <?php if($f['p']<$pages): ?><a href="<?=escape($url([$prefix.'p'=>$f['p']+1]))?>">Next</a><?php endif; ?></div></div>
    <p class="small-muted"><?=$incident?'Application incidents are best-effort observations, not proof of overall service health. Raw logs and private payloads are not shown.':'Routine task history is retained for 90 days; failures and incomplete runs for 365 days, subject to maintenance. Last-known scheduled results are preserved.'?> CSV includes all filtered available rows, not just the displayed page.</p></section>
    <?php if($selected!==''): ?><dialog class="account-dialog audit-dialog" data-audit-dialog open aria-labelledby="<?=escape($prefix.'dialog-title')?>"><header class="seo-dialog-header"><h2 id="<?=escape($prefix.'dialog-title')?>"><?=$incident?'Incident details':'Task details'?></h2><a class="seo-dialog-close" href="<?=escape($url())?>" aria-label="Close details">×</a></header><div class="account-dialog-content">
    <?php if($detail===null): ?><p class="empty-state">Record not available in the selected history.</p><?php else: ?><h3><?=escape($detail['component'])?></h3><dl class="audit-details">
    <?php $fields=$incident?['Last observed','First observed','UTC group date','Component','Severity','Source','Description','Occurrences']:['Started','Finished','Task','Result','Mode','Duration seconds','Details'];
    foreach(array_combine($fields,log_history_values($detail,$type)) as $key=>$value): ?><dt><?=escape($key)?></dt><dd><?=escape($value===''?'—':$value)?></dd><?php endforeach; ?></dl><?php endif; ?></div></dialog><?php endif;
}
function render_backups(): void {
    $folders = local_deployment_backups();
    ?><div class="notice-strip"><strong>Backup safety</strong><span> Existing deployment backup folders are read directly from Hostinger outside public_html. Presence does not prove that a backup has been restore-tested.</span></div>
    <section class="panel"><div class="panel-heading"><h2>Hostinger deployment backups</h2><span class="small-muted">Last 30 directories, read-only</span></div>
    <?php if (!$folders): ?><p class="empty-state">No readable deployment backup directories found. This does not mean Hostinger account backups are absent.</p>
    <?php else: ?><div class="table-scroll"><table><thead><tr><th>Backup run</th><th>Last updated</th><th>Asset manifest</th></tr></thead><tbody>
    <?php foreach($folders as $folder): ?><tr><td><code><?=escape($folder['name'])?></code></td><td><?=escape($folder['modified_at'])?></td><td><?= $folder['manifest'] ? 'Present' : 'Not recorded' ?></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?></section>
    <?php $rows=query_all('SELECT * FROM admin_backups ORDER BY created_at DESC LIMIT 200'); ?>
    <section class="panel"><div class="panel-heading"><h2>Additional backup inventory</h2></div>
    <?php if (!$rows): ?><p class="empty-state">No additional backup inventory has been imported; restore and creation actions are not yet connected.</p>
    <?php else: ?><div class="table-scroll"><table><thead><tr><th>Created</th><th>Name</th><th>Type</th><th>Status</th><th>Last verified</th></tr></thead><tbody>
    <?php foreach($rows as $r): ?><tr><td><?=escape($r['created_at'])?></td><td><?=escape($r['backup_name'])?></td><td><?=escape($r['backup_kind'])?></td><td><span class="status"><?=escape($r['status'])?></span></td><td><?=escape($r['verified_at'] ?: 'Not verified')?></td></tr><?php endforeach; ?></tbody></table></div><?php endif; ?></section><?php
}
function render_password_fields(string $label='New password',bool $generate=false): void {
    ?><label><?=escape($label)?><input name="password" type="password" minlength="14" maxlength="72" autocomplete="new-password" required></label>
    <label>Confirm password<input name="password_confirm" type="password" minlength="14" maxlength="72" autocomplete="new-password" required></label>
    <?php if ($generate): ?><button type="button" class="secondary" data-generate-account-password>Generate password</button><output class="generated-password" data-generated-account-password hidden></output><?php endif; ?>
    <small class="muted">14–72 bytes. Use a unique password; ASCII passphrases are recommended.</small><?php
}
function render_account_password(array $user): void {
    ?><section class="panel account-password-panel"><h2><?=!empty($user['must_change_password'])?'Set your personal password':'Change your password'?></h2>
    <?php if (!empty($user['must_change_password'])): ?><p>Your temporary password must be replaced before you can access the administration.</p><?php endif; ?>
    <form method="post" action="/admin/?page=password" class="editor-form"><?=csrf_field()?><input type="hidden" name="action" value="change_own_password">
    <?php render_password_fields(); ?><button class="primary" type="submit">Save password</button></form>
    <p class="muted small">Changing your password signs out other sessions.</p></section><?php
}
function render_role_guide(): void {
    $modules=['dashboard'=>'Dashboard','analytics'=>'Analytics','affiliate'=>'Affiliate','inbox'=>'Messages','consents'=>'Cookie consent','redirects'=>'301 redirects','seo'=>'SEO manager','pricing'=>'Fares','jobs'=>'Automation & logs','backups'=>'Backups','users'=>'Users & access','audit'=>'Audit trail'];
    ?><details class="account-role-guide"><summary>Role permissions</summary><div class="table-scroll"><table><thead><tr><th>Module</th><?php foreach(account_roles() as $label): ?><th><?=escape($label)?></th><?php endforeach; ?></tr></thead><tbody>
    <?php foreach($modules as $module=>$label): ?><tr><th scope="row"><?=escape($label)?></th><?php foreach(account_roles() as $role=>$unused): ?><td><?=role_allows($role,$module)?'Yes':'—'?></td><?php endforeach; ?></tr><?php endforeach; ?>
    </tbody></table></div><small>Module access only; individual actions also enforce their existing role restrictions. All owners have equal permissions.</small></details><?php
}
function render_users(array $user): void {
    require_permission($user,'users');
    $rows=query_all('SELECT id,username,role,active,created_at,last_login_at,full_name,email,must_change_password,password_changed_at,deleted_at FROM admin_users ORDER BY deleted_at IS NOT NULL, id');
    $live=array_values(array_filter($rows,static fn($r)=>$r['deleted_at']===null));
    $active=count(array_filter($live,static fn($r)=>(bool)$r['active']));
    $owners=count(array_filter($live,static fn($r)=>$r['role']==='owner'&&(bool)$r['active']));
    $q=is_string($_GET['q']??null)?substr(trim($_GET['q']),0,200):'';
    $role=is_string($_GET['role']??null)&&isset(account_roles()[$_GET['role']])?$_GET['role']:'';
    $status=is_string($_GET['status']??null)&&in_array($_GET['status'],['active','disabled','archived'],true)?$_GET['status']:'';
    $filtered=array_values(array_filter($rows,static function($r) use ($q,$role,$status) {
        if ($role!==''&&$r['role']!==$role) return false;
        $state=$r['deleted_at']!==null?'archived':((bool)$r['active']?'active':'disabled');
        if ($status===''?$state==='archived':$state!==$status) return false;
        return $q===''||mb_stripos(implode(' ',[$r['username'],$r['full_name'],$r['email']]),$q,0,'UTF-8')!==false;
    }));
    $nav=static fn(array $more=[])=>'/admin/?'.http_build_query(['page'=>'users']+array_replace(['q'=>$q,'role'=>$role,'status'=>$status],$more));
    $selected=null;
    $id=filter_var($_GET['account']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
    if ($id) foreach($rows as $r) if ((int)$r['id']===$id) {$selected=$r;break;}
    $add=($_GET['add']??null)==='1';
    ?><div class="stat-grid account-stats"><?php foreach([['Total users',count($live)],['Active',$active],['Disabled',count($live)-$active],['Active owners',$owners]] as [$label,$value]): ?><div class="stat-card"><span class="stat-label"><?=escape($label)?></span><strong class="stat-value"><?=$value?></strong></div><?php endforeach; ?></div>
    <section class="panel"><div class="panel-heading"><h2>Existing accounts</h2><a class="primary" href="<?=escape($nav(['add'=>'1']))?>">Add user</a></div>
    <form method="get" action="/admin/" class="account-filters"><input type="hidden" name="page" value="users">
    <label>Search<input name="q" value="<?=escape($q)?>" placeholder="Username, name or email"></label>
    <label>Role<?php form_select('role',[''=>'All roles']+account_roles(),$role); ?></label>
    <label>Status<?php form_select('status',[''=>'Current accounts','active'=>'Active','disabled'=>'Disabled','archived'=>'Deleted / archived'],$status); ?></label>
    <button type="submit" class="secondary">Filter</button><a href="/admin/?page=users">Reset</a></form>
    <div class="table-scroll"><table class="account-table"><thead><tr><th>Username</th><th>Full name</th><th>Role</th><th>Status</th><th>Created</th><th>Last sign-in</th><th>Action</th></tr></thead><tbody>
    <?php foreach($filtered as $r): ?><tr><td><strong><?=escape($r['username'])?></strong><?php if ((int)$r['id']===(int)$user['id']): ?> <small>(You)</small><?php endif; ?></td><td><?=escape($r['full_name']??'—')?></td><td><?=escape(account_roles()[$r['role']])?></td><td><?= $r['deleted_at']!==null?'Deleted':((bool)$r['active']?'Active':'Disabled') ?><?php if ((bool)$r['must_change_password']&&$r['deleted_at']===null): ?><small class="account-pending">Password change required</small><?php endif; ?></td><td><?=escape(israel_time($r['created_at']))?></td><td><?=escape($r['last_login_at']?israel_time($r['last_login_at']):'Never')?></td><td><a href="<?=escape($nav(['account'=>(int)$r['id']]))?>">Manage</a></td></tr><?php endforeach; ?>
    </tbody></table></div><?php if (!$filtered): ?><p class="empty-state">No matching accounts.</p><?php endif; ?>
    <?php render_role_guide(); ?><p class="small-muted">Only owners can manage accounts. There is no public registration.</p></section>
    <?php if ($add||$selected!==null): $self=$selected!==null&&(int)$selected['id']===(int)$user['id'];$archived=$selected!==null&&$selected['deleted_at']!==null; ?>
    <dialog class="account-dialog" data-account-dialog open aria-labelledby="account-dialog-title">
    <header class="seo-dialog-header"><h2 id="account-dialog-title"><?=$add?'Add user':escape($selected['username'])?></h2><a class="seo-dialog-close" href="<?=escape($nav())?>" aria-label="Close details">×</a></header><div class="account-dialog-content">
    <?php if ($add): ?><form action="/admin/?page=users" method="post" class="editor-form" autocomplete="off"><?=csrf_field()?><input type="hidden" name="action" value="create_user">
    <label>Username<input name="username" minlength="3" maxlength="64" pattern="[A-Za-z][A-Za-z0-9_.\-]{2,63}" autocomplete="off" required></label>
    <label>Full name (optional)<input name="full_name" maxlength="120"></label><label>Email (optional)<input name="email" type="email" maxlength="254"></label>
    <label>Access level<?php form_select('role',account_roles(),'viewer'); ?></label><p class="small-muted">Owner grants full access, including management of other owners. Administrator, Editor and Viewer have limited access.</p>
    <?php render_password_fields('Temporary password',true); ?><p class="small-muted">The new user must replace the temporary password on first sign-in.</p><button class="primary" type="submit">Create user</button></form>
    <?php else: ?>
    <p class="small-muted">Created: <?=escape(israel_time($selected['created_at']))?> · Password changed: <?=escape(israel_time($selected['password_changed_at']))?></p>
    <?php if (!$archived): ?>
    <form method="post" action="/admin/?page=users" class="editor-form"><?=csrf_field()?><input type="hidden" name="action" value="update_user"><input type="hidden" name="id" value="<?=(int)$selected['id']?>">
    <label>Full name (optional)<input name="full_name" maxlength="120" value="<?=escape($selected['full_name'])?>"></label><label>Email (optional)<input name="email" type="email" maxlength="254" value="<?=escape($selected['email'])?>"></label>
    <?php if ($self): ?><input type="hidden" name="role" value="owner"><input type="hidden" name="active" value="1"><p>Owner · Your account</p><?php else: ?><label>Access level<?php form_select('role',account_roles(),$selected['role']); ?></label><label class="inline-check"><input type="checkbox" name="active" value="1" <?=$selected['active']?'checked':''?>> Active</label><?php endif; ?>
    <button type="submit" class="primary">Save changes</button></form>
    <hr><h3>Account security</h3>
    <?php if ($self): ?><a class="secondary" href="/admin/?page=password">Change password</a><?php else: ?>
    <form method="post" action="/admin/?page=users" class="editor-form"><?=csrf_field()?><input type="hidden" name="action" value="reset_password"><input type="hidden" name="id" value="<?=(int)$selected['id']?>"><?php render_password_fields('Temporary password',true); ?><button type="submit" class="secondary">Reset password</button></form><?php endif; ?>
    <form method="post" action="/admin/?page=users" class="account-security-action" data-account-confirm="Revoke every existing session for this account?"><?=csrf_field()?><input type="hidden" name="action" value="revoke_user_sessions"><input type="hidden" name="id" value="<?=(int)$selected['id']?>"><button type="submit" class="secondary">Revoke all sessions</button></form>
    <?php if (!$self): ?><form method="post" action="/admin/?page=users" class="account-security-action" data-account-confirm="Delete this account from active use? Audit history and username will be retained."><?=csrf_field()?><input type="hidden" name="action" value="archive_user"><input type="hidden" name="id" value="<?=(int)$selected['id']?>"><label class="inline-check"><input type="checkbox" name="confirmed" value="1" required> Confirm account deletion</label><button type="submit" class="secondary account-delete">Delete account</button></form><?php endif; ?>
    <?php endif; ?>
    <details class="account-role-guide"><summary>Recent account activity (last 50)</summary><div class="table-scroll"><table><thead><tr><th>Time</th><th>Action</th><th>Actor</th></tr></thead><tbody><?php foreach(user_activity((int)$selected['id']) as $event): ?><tr><td><?=escape(israel_time($event['occurred_at']))?></td><td><?=escape(str_replace('_',' ',$event['action']))?></td><td><?=escape($event['actor']??'System')?></td></tr><?php endforeach; ?></tbody></table></div></details>
    <?php endif; ?></div></dialog><?php endif; ?><?php
}
function render_audit(array $user): void {
    require_permission($user,'audit');
    $f=audit_filters($_GET);$summary=audit_summary($user);$total=audit_total($user,$f);
    $pages=max(1,(int)ceil($total/$f['size']));$f['p']=min($pages,$f['p']);
    $offset=($f['p']-1)*$f['size'];$rows=audit_rows($user,$f,$f['size'],$offset);
    $url=static fn(array $extra=[])=>'/admin/?'.http_build_query(['page'=>'audit']+array_replace($f,$extra));
    $actors=[''=>'All users','none'=>'Unauthenticated / system'];foreach(audit_actor_options($user) as $actor) $actors[(string)$actor['id']]=$actor['username'];
    $modules=[''=>'All modules'];foreach(audit_scope($user) as $module) $modules[$module]=audit_modules()[$module];
    ?><div class="stat-grid account-stats"><?php foreach([['Total events','total'],['Last 24 hours','recent'],['Sign-ins (24h)','signins'],['Failed sign-ins recorded (24h)','failed']] as [$label,$key]): ?><div class="stat-card"><span class="stat-label"><?=escape($label)?></span><strong class="stat-value"><?=(int)($summary[$key]??0)?></strong></div><?php endforeach; ?></div>
    <section class="panel"><div class="panel-heading"><h2>Security and management audit</h2><a class="secondary" href="<?=escape($url(['export'=>'audit-csv']))?>">Export CSV</a></div>
    <form method="get" action="/admin/" class="audit-filters"><input type="hidden" name="page" value="audit">
    <label>Search<input name="q" maxlength="120" value="<?=escape($f['q'])?>" placeholder="User, item or action"></label>
    <label>From<input type="date" name="from" value="<?=escape($f['from'])?>"></label><label>To<input type="date" name="to" value="<?=escape($f['to'])?>"></label>
    <label>User<?php form_select('actor',$actors,$f['actor']); ?></label><label>Module<?php form_select('module',$modules,$f['module']); ?></label><label>Action<?php form_select('action',[''=>'All actions']+audit_actions(),$f['action']); ?></label>
    <label>Order<?php form_select('dir',['desc'=>'Newest first','asc'=>'Oldest first'],$f['dir']); ?></label><label>Per page<?php form_select('size',['25'=>'25','50'=>'50','100'=>'100'],(string)$f['size']); ?></label>
    <button class="secondary" type="submit">Filter</button><a href="/admin/?page=audit">Reset</a><a href="/admin/?page=audit&amp;from=&amp;to=">All dates</a></form>
    <?php if($f['from']!==''&&$f['to']!==''&&$f['from']>$f['to']): ?><p class="alert alert-error">Choose a valid date range.</p><?php endif; ?>
    <div class="table-scroll"><table class="audit-table"><thead><tr><th><a href="<?=escape($url(['dir'=>$f['dir']==='asc'?'desc':'asc','p'=>1]))?>">Date &amp; time <?=$f['dir']==='asc'?'↑':'↓'?></a></th><th>User</th><th>Module</th><th>Action</th><th>Item</th><th>Details</th></tr></thead><tbody>
    <?php foreach($rows as $row): ?><tr><td><?=escape(israel_time($row['occurred_at']))?></td><td><?=escape(audit_actor($row))?></td><td><?=escape(audit_modules()[$row['module']]??'Other module')?></td><td class="<?=in_array($row['action'],audit_security_actions(),true)?'audit-security':($row['action']==='login'?'audit-signin':'')?>"><?=escape(audit_event_label($row))?></td><td><?=escape(audit_item($row)?:'—')?></td><td><a href="<?=escape($url(['event'=>(int)$row['id']]))?>">View</a></td></tr><?php endforeach; ?></tbody></table></div>
    <?php if(!$rows): ?><p class="empty-state">No matching events.</p><?php endif; ?>
    <div class="audit-pagination"><span class="small-muted">Showing <?=$total?$offset+1:0?>–<?=min($offset+count($rows),$total)?> of <?=$total?> events</span><div><?php if($f['p']>1): ?><a href="<?=escape($url(['p'=>$f['p']-1]))?>">Previous</a><?php endif; ?> <span><?=$f['p']?> of <?=$pages?></span> <?php if($f['p']<$pages): ?><a href="<?=escape($url(['p'=>$f['p']+1]))?>">Next</a><?php endif; ?></div></div>
    <p class="small-muted">Security counters reflect recorded events; repeated rejected requests may be sampled. Routine page views and scheduled jobs are not included.</p></section>
    <?php $event=filter_var($_GET['event']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
    if($event): $row=audit_rows($user,$f,1,0,$event)[0]??null; ?>
    <dialog class="account-dialog audit-dialog" data-audit-dialog open aria-labelledby="audit-dialog-title"><header class="seo-dialog-header"><h2 id="audit-dialog-title">Activity details</h2><a class="seo-dialog-close" href="<?=escape($url())?>" aria-label="Close details">×</a></header><div class="account-dialog-content">
    <?php if(!$row): ?><p class="empty-state">Event not available.</p><?php else: ?><h3><?=escape(audit_event_label($row))?></h3><dl class="audit-details">
    <?php foreach(['Date & time'=>israel_time($row['occurred_at']),'Performed by'=>audit_actor($row),'Module'=>audit_modules()[$row['module']]??'Other module','Item'=>audit_item($row)?:'—'] as $key=>$value): ?><dt><?=escape($key)?></dt><dd><?=escape($value)?></dd><?php endforeach; ?>
    <?php foreach(audit_safe_details($row) as $key=>$value): ?><dt><?=escape(audit_detail_label($key))?></dt><dd><?=escape($value)?></dd><?php endforeach; ?></dl>
    <?php if(!audit_safe_details($row)): ?><p class="small-muted">No additional recorded details.</p><?php endif; endif; ?></div></dialog><?php endif;
}
function render_module(string $page, array $user): void {
    switch ($page) {
        case 'dashboard': render_dashboard($user); break;
        case 'analytics': require_once __DIR__.'/AnalyticsDashboard.php'; render_analytics($user); break;
        case 'affiliate': require_once __DIR__.'/AnalyticsDashboard.php'; render_affiliate($user); break;
        case 'inbox': render_inbox($user); break;
        case 'consents': render_consents(); break;
        case 'redirects': render_redirects($user); break;
        case 'seo': render_seo($user); break;
        case 'pricing': require_once __DIR__.'/FareViews.php'; render_fares($user); break;
        case 'jobs': render_jobs($user); break;
        case 'backups': render_backups(); break;
        case 'users': render_users($user); break;
        case 'audit': render_audit($user); break;
        default: echo '<p class="empty-state">Unknown page.</p>';
    }
}
