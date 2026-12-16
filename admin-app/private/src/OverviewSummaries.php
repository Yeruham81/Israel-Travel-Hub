<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once __DIR__.'/ConsentDashboard.php';

/** Fixed labels, escaped values and module-local links; null is never zero. */
function overview_summary_row(string $label,mixed $value,?string $href=null,string $suffix='',?string $band=null): void {
    $display=$value===null?'—':analytics_dashboard_number((string)$value).$suffix;
    ?><div class="overview-summary-row"><dt><?php if($band!==null): ?><span class="content-review-dot" data-review-band="<?=escape($band)?>" aria-hidden="true"></span><?php endif; ?><?php if($href!==null): ?><a href="<?=escape($href)?>"><?=escape($label)?></a><?php else: ?><?=escape($label)?><?php endif; ?></dt><dd><?=escape($display)?></dd></div><?php
}
function overview_summary_heading(string $label,string $href): void {
    ?><div class="panel-heading"><h2><?=escape($label)?></h2><a href="<?=escape($href)?>">View all ↗</a></div><?php
}
function overview_summary_note(string $note): void {
    ?><p class="small-muted overview-summary-note"><?=escape($note)?></p><?php
}

function render_overview_messages(array $section,array $range): void {
    $counts=$section['data']['counts']??null;
    $recent=$section['data']['recent']??[];
    ?><section class="panel overview-summary" id="overview-messages">
      <?php overview_summary_heading('Messages',overview_period_link('inbox',$range)); ?>
      <?php if($counts===null): ?><p class="empty-state">Message data unavailable.</p>
      <?php else: ?>
      <dl class="overview-summary-list">
        <?php overview_summary_row('Messages today',$counts['today'], '/admin/?'.http_build_query(['page'=>'inbox','from'=>$range['to'],'to'=>$range['to']]));
        if($range['preset']!=='today')overview_summary_row('Selected period',$counts['selected'],overview_period_link('inbox',$range));
        overview_summary_row('All enquiries',$counts['total'],'/admin/?page=inbox'); ?>
      </dl>
      <h3>Latest enquiries · all dates</h3>
      <?php if(!$recent): ?><p class="empty-state">No enquiry records yet.</p>
      <?php else: ?><ul class="overview-recent-messages"><?php foreach(array_slice($recent,0,5) as $row): ?>
        <li><a href="/admin/?page=inbox&amp;id=<?=(int)$row['id']?>"><?=escape($row['subject'])?></a>
          <small><?=escape(israel_time((string)$row['received_at']))?></small></li>
      <?php endforeach; ?></ul><?php endif; endif; ?>
    </section><?php
}

function overview_affiliate_group(string $label,?array $report,array $metrics,?string $note=null): void {
    ?><div class="overview-affiliate-group"><h3><?=escape($label)?></h3>
    <?php if($report===null||!isset($report['summary'])): ?><p class="small-muted">Unavailable</p><?php else: ?>
    <dl class="overview-summary-list"><?php foreach($metrics as [$key,$text,$unit]){
        overview_summary_row($text,$report['summary']['totals'][$key]??null,null,$unit);
    } ?></dl>
    <?php if($note!==null) overview_summary_note($note);
    overview_summary_note($report['summary']['data'].'/'.$report['summary']['days'].' days with data');
    endif; ?></div><?php
}

function render_overview_affiliate(array $section,array $range): void {
    $reports=$section['data']['reports']??[];
    ?><section class="panel overview-summary" id="overview-affiliate">
      <?php overview_summary_heading('Affiliate',overview_period_link('affiliate',$range,$section)); ?>
      <?php if(!$reports): ?><p class="empty-state"><?=escape(overview_display_state($section,null))?></p>
      <?php else:
      if(($section['data']['from']??$range['from'])>$range['from']) overview_summary_note('Reporting begins '.$section['data']['from'].'.');
      foreach($reports as $entry):
        $source=$entry['source'];$report=$entry['data']??null;
        if($source==='tp-stats') {
            overview_affiliate_group('Travelpayouts · website project',$report,[
                ['paid_actions_count','Paid actions',''],['processing_actions_count','Processing actions',''],
                ['processing_profit_usd_sum','Processing profit',' USD']
            ]);
        } elseif($source==='awin-performance') {
            // Each region remains separate, including identical currency scopes.
            overview_affiliate_group($report['label']??'Awin · regional traffic',$report,[['clicks','Clicks','']]);
        } elseif($source==='awin-transactions') {
            ?><div class="overview-affiliate-group"><h3>Awin · publisher transactions</h3>
            <?php if(!isset($report['summary'])): ?><p class="small-muted">Unavailable</p><?php else:
                $s=$report['summary']; ?>
                <dl class="overview-summary-list"><?php
                overview_summary_row('Approved transactions',$s['totals']['approved_count']??null);
                overview_summary_row('Pending transactions',$s['totals']['pending_count']??null);
                foreach($s['currencies']??[] as $currency=>$states){
                    overview_summary_row('Approved commission · '.$currency,$states['approved']??null);
                    overview_summary_row('Pending commission · '.$currency,$states['pending']??null);
                } ?></dl>
                <?php overview_summary_note($s['data'].'/'.$s['days'].' days with data'); endif; ?>
            </div><?php
        } elseif($source==='cj') {
            overview_affiliate_group('CJ Affiliate · website commissions',$report,[
                ['record_count','Commission records',''],['net_commission_usd_sum','Net commission',' USD']
            ]);
        }
      endforeach; endif; ?>
    </section><?php
}

function render_overview_seo(array $section): void {
    $s=$section['data'];$meta=$s['metadata']['data']??[];$links=$s['links']??overview_result('unknown');
    $index=$s['index']??null;
    ?><section class="panel overview-summary" id="overview-seo">
      <?php overview_summary_heading('SEO manager','/admin/?page=seo'); ?>
      <dl class="overview-summary-list"><?php
      overview_summary_row('Published pages',$s['pages']??null);
      overview_summary_row('Missing metadata',$meta['missing']??null,'/admin/?page=seo&status=missing');
      overview_summary_row('Noindex directives',$meta['noindex']??null,'/admin/?page=seo&status=noindex');
      if(($meta['unread']??0)>0) overview_summary_row('Unreadable pages',$meta['unread'],'/admin/?page=seo&status=unread');
      $broken=$links['data']['states']['broken']??null;
      // Partial zero is not proof of absence. Positive findings remain useful.
      overview_summary_row('Broken internal targets',$links['state']!=='available'&&$broken===0?null:$broken,'/admin/?page=seo&status=link_broken');
      ?></dl>
      <?php if(($s['metadata']['state']??'unknown')!=='available') overview_summary_note('Metadata coverage incomplete.');
      if($links['state']!=='available') overview_summary_note('Internal link coverage incomplete.');
      if($index!==null): $i=$index['data']; ?>
      <h3>Google indexing</h3><dl class="overview-summary-list"><?php
        overview_summary_row('Indexed',$i['indexed']??null,'/admin/?page=seo&index_status=indexed');
        overview_summary_row('Excluded',$i['excluded']??null,'/admin/?page=seo&index_status=excluded');
        overview_summary_row('Indexing errors',$i['error']??null,'/admin/?page=seo&index_status=error');
        $unknown=isset($i['unknown'],$i['unchecked'],$i['stale'])?$i['unknown']+$i['unchecked']+$i['stale']:null;
        overview_summary_row('Unknown / unchecked / stale',$unknown);
      ?></dl><?php if($index['state']!=='available') overview_summary_note('Index coverage incomplete.'); endif; ?>
    </section><?php
}

function render_overview_content(array $section): void {
    $s=$section['data'];
    ?><section class="panel overview-summary" id="overview-content">
      <?php overview_summary_heading('Content','/admin/?page=content'); ?>
      <dl class="overview-summary-list"><?php
      overview_summary_row('Published pages',$s['pages']??null);
      overview_summary_row('Published this month',$s['published_this_month']??null);
      overview_summary_row('Updated this month',$s['updated_this_month']??null);
      overview_summary_row('Reviewed this month',$s['reviewed_this_month']??null);
      ?></dl><h3>Review status</h3><dl class="overview-summary-list"><?php
      foreach(['recent'=>'Recently reviewed','approaching'=>'Review approaching','overdue'=>'Review overdue','unknown'=>'Not recorded'] as $band=>$label) {
          overview_summary_row($label,$s['review_bands'][$band]??null,'/admin/?'.http_build_query(['page'=>'content','date_type'=>'reviewed','age'=>$band]),'', $band);
      }
      ?></dl><?php if($section['state']!=='available') overview_summary_note('Content dates unavailable.'); ?>
    </section><?php
}

function render_overview_consent(array $section,array $range): void {
    $t=$section['data']['totals']??null;
    ?><section class="panel overview-summary" id="overview-consents">
      <?php overview_summary_heading('Cookie consent','/admin/?'.http_build_query(['page'=>'consents','range'=>'custom','from'=>$range['from'],'to'=>$range['to']])); ?>
      <?php if($t===null): ?><p class="empty-state">Consent data unavailable.</p>
      <?php else:
        $classified=(int)$t['classified'];
        $palette=['accept_all'=>'#23845e','essential_only'=>'#8796a8','custom'=>'#bd8c32'];
        ?><dl class="overview-summary-list"><?php overview_summary_row('Recorded choices',$t['total']); ?></dl>
        <?php if($classified>0): ?>
        <svg class="overview-consent-bar" viewBox="0 0 300 12" role="img" aria-label="Distribution of classified recorded choices">
          <?php $offset=0;foreach(CONSENT_ACTIONS as $key=>$label):
            $width=300*(int)$t[$key]/$classified;
            ?><rect x="<?=round($offset,4)?>" y="0" width="<?=round($width,4)?>" height="12" fill="<?=escape($palette[$key])?>"><title><?=escape($label.': '.consent_rate_text(consent_percentage((int)$t[$key],$classified)))?></title></rect><?php
            $offset+=$width;endforeach; ?>
        </svg><?php endif; ?>
        <dl class="overview-summary-list"><?php foreach(CONSENT_ACTIONS as $key=>$label):
          ?><div class="overview-summary-row"><dt><span class="overview-choice-key overview-choice-<?=escape($key)?>"></span><?=escape($label)?></dt>
          <dd><?=escape(consent_rate_text(consent_percentage((int)$t[$key],$classified)))?> <small>(<?=number_format((int)$t[$key])?>)</small></dd></div><?php endforeach;
          if($t['unknown']>0) overview_summary_row('Unclassified choices',$t['unknown']);
        ?></dl>
        <?php if($classified===0) overview_summary_note('No classified choices recorded.');
        elseif($t['unknown']>0) overview_summary_note('Rates use classified choices only.');
        endif; ?>
      <?php $storage=$section['data']['health']['data']['storage']??[];
      if(!empty($storage['expired'])||!empty($storage['expired_rate'])): ?><p class="small-muted overview-summary-note">Expired consent receipts or rate-limit hashes await retention cleanup. <a href="/admin/?page=consents#consent-health">Consent health</a></p><?php endif; ?>
    </section><?php
}

/** Current administrative counts, not visitor activity and not tied to the reporting preset. */
function render_overview_administration(array $sections,int $now): void {
    if(!isset($sections['users'])&&!isset($sections['audit'])&&!isset($sections['redirects']))return;
    ?><section class="panel overview-summary" id="overview-administration">
      <div class="panel-heading"><h2>Administration</h2></div>
      <dl class="overview-summary-list"><?php
      if(isset($sections['users'])) {
          $u=$sections['users']['data'];
          overview_summary_row('Active accounts',$u['active']??null,'/admin/?page=users&status=active');
          overview_summary_row('Disabled accounts',isset($u['total'],$u['active'])?$u['total']-$u['active']:null,'/admin/?page=users&status=disabled');
      }
      if(isset($sections['audit'])) {
          $a=$sections['audit']['data'];
          $local=(new \DateTimeImmutable('@'.$now))->setTimezone(new \DateTimeZone('Asia/Jerusalem'));
          // Audit filters are calendar dates, not an exact rolling 24-hour filter.
          $href='/admin/?'.http_build_query(['page'=>'audit','from'=>$local->modify('-1 day')->format('Y-m-d'),'to'=>$local->format('Y-m-d')]);
          overview_summary_row('Audit events (24h)',$a['recent']??null,$href);
          overview_summary_row('Sign-ins (24h)',$a['signins']??null,$href.'&action=login');
          overview_summary_row('Failed sign-ins recorded (24h)',$a['failed']??null,$href.'&action=login_failed');
      }
      if(isset($sections['redirects']))overview_summary_row('301 redirects',$sections['redirects']['data']['rules']??null,'/admin/?page=redirects');
      ?></dl>
    </section><?php
}

function render_overview_summaries(array $overview): void {
    $sections=$overview['sections'];$range=$overview['range'];
    ?><div class="overview-summary-grid">
      <?php if(isset($sections['inbox'])) render_overview_messages($sections['inbox'],$range);
      if(isset($sections['affiliate'])) render_overview_affiliate($sections['affiliate'],$range);
      if(isset($sections['seo'])) render_overview_seo($sections['seo']);
      if(isset($sections['content'])) render_overview_content($sections['content']);
      if(isset($sections['consents'])) render_overview_consent($sections['consents'],$range);
      render_overview_administration($sections,(int)($overview['as_of']??time())); ?>
    </div><?php
}
