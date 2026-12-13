<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

const CONTENT_SOURCE_LIMIT=1_000_000;

/** Only public source categories are eligible for inspection, never arbitrary paths. */
function content_source_path(string $file): bool {
    return strlen($file)<=500 &&
        preg_match('~^src/(?:routes|route-heads|components|data)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+\.(?:tsx?|json)$~D',$file)===1 &&
        !str_contains($file,'..') && !str_starts_with($file,'src/data/generated/') &&
        !str_contains($file,'/api.') && !str_contains($file,'/__root.') &&
        !preg_match('~\.(?:test|spec|server)\.~',$file) &&
        !str_ends_with($file,'.generated.json') &&
        !in_array($file,['src/data/content-dates.json','src/data/seo-overrides.json'],true);
}

/** Resolve a single canonical page against a versioned, private deployment manifest. */
function content_source_selection(array $snapshot,string $commit,array $paths,mixed $page,mixed $file=null): array {
    if (!is_string($page)||!seo_page_path($page)||!in_array($page,$paths,true)) throw new RuntimeException('Unknown content page.');
    if (($snapshot['version']??null)!==1||($snapshot['commit']??null)!==$commit||
        !preg_match('/^[a-f0-9]{40}$/D',$commit)||!is_array($snapshot['pages']??null)||
        !is_array($snapshot['files']??null)) throw new RuntimeException('Source inventory is not synchronized with the published website.');
    $actual=array_keys($snapshot['pages']);$expected=$paths;sort($actual,SORT_STRING);sort($expected,SORT_STRING);
    if ($actual!==$expected) throw new RuntimeException('Source inventory does not match the sitemap.');
    $entry=$snapshot['pages'][$page];
    if (!is_array($entry)||!is_string($entry['route']??null)||!is_array($entry['files']??null)||
        !array_is_list($entry['files'])||!in_array($entry['route'],$entry['files'],true)||
        !str_starts_with($entry['route'],'src/routes/')||!content_source_path($entry['route'])) throw new RuntimeException('Invalid page source mapping.');
    $options=[];
    foreach ($entry['files'] as $candidate) {
        if (!is_string($candidate)||!content_source_path($candidate)) continue;
        $meta=$snapshot['files'][$candidate]??null;
        if (!is_array($meta)||!in_array($meta['kind']??null,['route','metadata','component','data'],true)||
            !is_int($meta['count']??null)||$meta['count']<1||$meta['count']>count($paths)) throw new RuntimeException('Invalid source inventory entry.');
        $options[$candidate]=$meta;
    }
    $selected=$file===null?$entry['route']:$file;
    if (!is_string($selected)||!isset($options[$selected])) throw new RuntimeException('Source file is not listed for this page.');
    return ['page'=>$page,'file'=>$selected,'options'=>$options,'commit'=>$commit];
}

function content_source_url(string $commit,string $file): string {
    if (!preg_match('/^[a-f0-9]{40}$/D',$commit)||!content_source_path($file)) throw new RuntimeException('Invalid source reference.');
    return 'https://raw.githubusercontent.com/Yeruham81/Israel-Travel-Hub/'.$commit.'/'.$file;
}

/** Public repository, fixed HTTPS host, immutable commit, bounded response, no credentials. */
function content_source_read(string $commit,string $file): string {
    if (!function_exists('curl_init')) throw new RuntimeException('GitHub source reading is unavailable.');
    $ch=curl_init(content_source_url($commit,$file));
    if (!$ch) throw new RuntimeException('GitHub source reading is unavailable.');
    $raw='';
    curl_setopt_array($ch,[
        CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
        CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>8,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
        CURLOPT_PROXY=>'',CURLOPT_USERAGENT=>'Israel Taxi Travel Content viewer',
        CURLOPT_WRITEFUNCTION=>static function($ch,string $chunk) use (&$raw): int {
            if (strlen($raw)+strlen($chunk)>CONTENT_SOURCE_LIMIT) return 0;
            $raw.=$chunk;return strlen($chunk);
        },
    ]);
    $ok=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
    if ($ok===false||$status!==200||$raw===''||str_contains($raw,"\0")||!preg_match('//u',$raw)) throw new RuntimeException('GitHub source could not be loaded.');
    return $raw;
}

function content_source_html(string $root,array $paths,mixed $page): string {
    if (!is_string($page)||!seo_page_path($page)||!in_array($page,$paths,true)) throw new RuntimeException('Unknown content page.');
    return seo_read_file($root,trim($page,'/').($page==='/'?'':'/').'index.html',SEO_HTML_LIMIT,true);
}

/** Local working copy only; no form submission or server persistence. */
function render_content_source_editor(string $raw): void {
    ?>
    <div data-content-editor>
      <div class="content-editor-tools" data-editor-tools hidden>
        <label>Find text<input type="text" data-editor-find autocomplete="off"></label>
        <label>Replace with<input type="text" data-editor-replacement autocomplete="off"></label>
        <button type="button" data-editor-next>Find next</button>
        <button type="button" data-editor-replace>Replace selection</button>
        <button type="button" data-editor-compare>Compare changes</button>
        <button type="button" data-editor-reset>Discard edits</button>
      </div>
      <p class="small-muted" data-editor-status role="status">Local editing requires JavaScript. Saving is not enabled yet.</p>
      <textarea class="content-source-code" data-editor-source aria-label="Editable source code" rows="25" wrap="off" spellcheck="false" readonly><?="\n".escape($raw)?></textarea>
      <section data-editor-diff hidden>
        <h3>Changed source region</h3>
        <p class="small-muted" data-editor-diff-range></p>
        <div class="content-editor-diff">
          <div><h4>Original</h4><pre data-editor-before></pre></div>
          <div><h4>Edited</h4><pre data-editor-after></pre></div>
        </div>
      </section>
    </div>
    <?php
}

function render_content_source(array $user,array $rows,array $query,string $private,string $root): void {
    require_permission($user,'content');
    $paths=array_column($rows,'path');$page=$query['edit']??null;
    $back='/admin/?page=content';
    if (!is_string($page)||!seo_page_path($page)||!in_array($page,$paths,true)) {
        ?><section class="panel"><a href="<?=escape($back)?>">Back to Content</a><p class="empty-state">Unknown content page.</p></section><?php
        return;
    }
    $mode=($query['view']??null)==='html'?'html':'source';
    $nav=static fn(array $extra=[]):string=>'/admin/?'.http_build_query(['page'=>'content','edit'=>$page]+$extra);
    $raw=null;$selection=null;$error=null;
    try {
        $commit=seo_published_commit($private);
        if ($commit===null) throw new RuntimeException('A verified deployment is required.');
        if ($mode==='html') {
            $raw=content_source_html($root,$paths,$page);
        } else {
            $snapshot=json_decode(seo_read_file($private,'content-source-snapshot.json',8_000_000),true,32,JSON_THROW_ON_ERROR);
            if (!is_array($snapshot)) throw new RuntimeException('Invalid source inventory.');
            $selection=content_source_selection($snapshot,$commit,$paths,$page,$query['file']??null);
            $raw=content_source_read($commit,$selection['file']);
        }
        if (seo_published_commit($private)!==$commit) throw new RuntimeException('Website deployment changed during this request.');
    } catch (RuntimeException|\JsonException $e) {
        $raw=null;$error='Source unavailable. Check the verified deployment or try again.';
    }
    ?>
    <section class="panel">
      <div class="panel-heading"><h2>Page source</h2><a href="<?=escape($back)?>">Back to Content</a></div>
      <p><a href="<?=escape(SEO_PUBLIC_ORIGIN.$page)?>" target="_blank" rel="noopener noreferrer"><?=escape($page)?></a></p>
      <p class="small-muted"><?=$mode==='html'?'Read only · Published HTML':'Local working copy · GitHub saving is not enabled yet.'?></p>
      <p><a href="<?=escape($nav(['view'=>'source']))?>"<?=$mode==='source'?' aria-current="page"':''?>>Source code</a> ·
        <a href="<?=escape($nav(['view'=>'html']))?>"<?=$mode==='html'?' aria-current="page"':''?>>Published HTML</a></p>
      <?php if ($mode==='source'&&$selection!==null): ?>
        <form method="get" action="/admin/" class="analytics-filters">
          <input type="hidden" name="page" value="content">
          <input type="hidden" name="edit" value="<?=escape($page)?>">
          <label>Source file<select name="file">
            <?php foreach ($selection['options'] as $name=>$meta): ?>
              <option value="<?=escape($name)?>"<?=$name===$selection['file']?' selected':''?>><?=escape($name.($meta['count']>1?' · '.$meta['count'].' pages':''))?></option>
            <?php endforeach; ?>
          </select></label><button type="submit" class="primary">Open</button>
        </form>
        <?php if ($selection['options'][$selection['file']]['count']>1): ?><p class="small-muted">Shared source — changes may affect other pages.</p><?php endif; ?>
        <p class="small-muted">Deployed commit: <?=escape(substr($selection['commit'],0,12))?> ·
          <a href="<?=escape('https://github.com/Yeruham81/Israel-Travel-Hub/blob/'.$selection['commit'].'/'.$selection['file'])?>" target="_blank" rel="noopener noreferrer">View on GitHub</a></p>
      <?php endif; ?>
      <?php if ($error!==null): ?><p class="empty-state"><?=escape($error)?></p>
      <?php elseif ($raw!==null&&$mode==='source'): render_content_source_editor($raw); ?>
      <?php elseif ($raw!==null): ?><textarea class="content-source-code" aria-label="Page source code" rows="25" wrap="off" readonly><?=escape($raw)?></textarea><?php endif; ?>
    </section>
    <?php
}
