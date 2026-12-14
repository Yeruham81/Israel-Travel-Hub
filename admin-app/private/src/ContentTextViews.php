<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
require_once __DIR__.'/ContentDraft.php';
require_once __DIR__.'/ContentHistory.php';

/** The text index is generated from canonical prerendered HTML, never from user input. */
function content_text_index(string $private,string $root): array {
    $commit=seo_published_commit($private);
    if ($commit===null) throw new RuntimeException('Verified deployment required.');
    $data=json_decode(seo_read_file($private,'content-text-snapshot.json',16_000_000),true,32,JSON_THROW_ON_ERROR);
    if (!is_array($data)) throw new RuntimeException('Invalid text index.');
    return content_text_validate($data,$commit,seo_sitemap_paths($root));
}
function content_text_validate(array $data,string $commit,array $paths): array {
    if (($data['version']??null)!==1||($data['commit']??null)!==$commit||
        !preg_match('/^[a-f0-9]{40}$/D',$commit)||!is_array($data['pages']??null)) throw new RuntimeException('Text index is not synchronized.');
    $actual=array_keys($data['pages']);sort($actual,SORT_STRING);sort($paths,SORT_STRING);
    if ($actual!==$paths) throw new RuntimeException('Text index does not match sitemap.');
    foreach ($data['pages'] as $path=>$entries) {
        if (!is_string($path)||!seo_page_path($path)||!is_array($entries)||!array_is_list($entries)||!$entries) throw new RuntimeException('Invalid indexed page.');
        foreach ($entries as $entry) {
            if (!is_array($entry)||!array_is_list($entry)||count($entry)!==3||
                !is_string($entry[0])||$entry[0]===''||!is_string($entry[1])||
                !preg_match('/^[a-z][a-z0-9-]*$/D',$entry[1])||!in_array($entry[2],['main','shared'],true)) throw new RuntimeException('Invalid indexed text.');
        }
    }
    return $data;
}
/** Search only a literal fragment of the selected original text, preserving each occurrence. */
function content_text_matches(array $index,mixed $page,mixed $id,mixed $fragment): array {
    if (!is_string($page)||!isset($index['pages'][$page])||!is_string($id)||
        !preg_match('/^(?:0|[1-9][0-9]{0,6})$/D',$id)||!isset($index['pages'][$page][(int)$id])||
        !is_string($fragment)||trim($fragment)===''||strlen($fragment)>8000||
        !str_contains($index['pages'][$page][(int)$id][0],$fragment)) throw new RuntimeException('Invalid selected text.');
    $matches=[];$total=0;
    foreach ($index['pages'] as $path=>$entries) {
        foreach ($entries as $i=>$entry) {
            $count=substr_count($entry[0],$fragment);
            if (!$count) continue;
            $total+=$count;
            if (count($matches)>=2000) throw new RuntimeException('Too many matches. Select a longer text fragment.');
            $matches[]=['page'=>$path,'id'=>$i,'text'=>$entry[0],'tag'=>$entry[1],'region'=>$entry[2],
                'count'=>$count,'before'=>$entries[$i-1][0]??'','after'=>$entries[$i+1][0]??''];
        }
    }
    return ['commit'=>$index['commit'],'matches'=>$matches,'occurrences'=>$total];
}

function content_text_endpoint(array $user,array $query): never {
    require_permission($user,'content');
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store, max-age=0');
    try {
        $private=dirname(__DIR__);
        $index=content_text_index($private,seo_webroot());
        if (($query['commit']??null)!==$index['commit']) throw new RuntimeException('Text index changed.');
        $result=content_text_matches($index,$query['edit']??null,$query['text_matches']??null,$query['fragment']??null);
        if (seo_published_commit($private)!==$index['commit']) throw new RuntimeException('Deployment changed.');
        echo json_encode($result,JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE);
    } catch (RuntimeException|\JsonException $e) {
        http_response_code(409);
        echo json_encode(['error'=>'Text matches unavailable. Select a longer fragment or reload the page.'],JSON_THROW_ON_ERROR);
    }
    exit;
}

function render_content_text(array $user,string $page,string $private,string $root): void {
    require_permission($user,'content');
    try {
        $index=content_text_index($private,$root);
        $entries=$index['pages'][$page]??null;
        if (!is_array($entries)||seo_published_commit($private)!==$index['commit']) throw new RuntimeException('Text unavailable.');
    } catch (RuntimeException|\JsonException $e) {
        ?><p class="empty-state">Text inventory unavailable. Complete a verified website deployment.</p><?php
        return;
    }
    ?>
    <?php $canSave=content_draft_allowed($user)&&content_draft_token()!==''; ?>
    <div data-content-editor data-page="<?=escape($page)?>" data-commit="<?=escape($index['commit'])?>" data-csrf="<?=escape(csrf_token())?>">
      <p class="small-muted">Select text in page order. <?= $canSave?'Save and validate text changes. Publication requires separate approval.':'GitHub draft saving is not enabled for this account.' ?></p>
      <div class="content-text-list">
        <?php foreach ($entries as $i=>[$text,$tag,$region]): ?>
          <button type="button" class="content-text-item" data-text-id="<?=$i?>"><small><?=escape($tag.($region==='shared'?' · shared area':''))?></small><span data-text-original><?=escape($text)?></span></button>
        <?php endforeach; ?>
      </div>
      <?php render_content_history($private,$index['commit'],$page,$entries,$canSave); ?>
      <section data-text-edit hidden>
        <h3>Edit selected text</h3>
        <label>Original text or fragment<textarea data-text-fragment rows="3"></textarea></label>
        <label>Replacement<textarea data-text-replacement rows="3"></textarea></label>
        <button type="button" data-text-search>Find matching pages</button>
        <p role="status" data-text-status></p>
        <div data-text-scope hidden>
          <p data-text-summary></p>
          <label><input type="radio" name="content-text-scope" value="current" checked> Current page only</label>
          <label><input type="radio" name="content-text-scope" value="all"> All matching pages</label>
          <label><input type="radio" name="content-text-scope" value="selected"> Selected pages</label>
          <div data-text-results></div>
          <button type="button" data-text-stage>Confirm local change</button>
        </div>
      </section>
      <section data-text-pending hidden><h3>Pending changes</h3><div data-text-proposals></div>
        <button type="button" data-text-clear>Discard all changes</button>
        <?php if ($canSave): ?><button type="button" class="primary" data-text-save>Save &amp; validate</button><?php endif; ?>
      </section>
      <p role="status" aria-live="polite" data-text-save-status></p>
      <button type="button" data-text-reload hidden>Reload updated content</button>
      <a data-text-draft-link hidden target="_blank" rel="noopener noreferrer">View saved GitHub draft</a>
      <?php if ($canSave): ?>
        <section data-text-validation hidden>
          <h3>Draft validation</h3>
          <button type="button" data-text-close-draft>Close draft</button>
          <button type="button" data-text-validate>Validate draft</button>
          <button type="button" data-text-refresh>Refresh status</button>
          <p role="status" data-text-validation-status></p>
          <a data-text-run-link hidden target="_blank" rel="noopener noreferrer">View validation run</a>
          <button type="button" data-text-approve hidden>Prepare pull request</button>
          <p role="status" data-text-review-status></p>
          <a data-text-review-link hidden target="_blank" rel="noopener noreferrer">View review preparation</a>
          <a data-text-pr-link hidden target="_blank" rel="noopener noreferrer">Review pull requests on GitHub</a>
          <section data-text-publication hidden>
            <h3>Publication</h3>
            <p role="status" data-text-publication-status></p>
            <button type="button" class="primary" data-text-publish hidden>Publish changes</button>
            <button type="button" data-text-publish-retry hidden>Retry publication</button>
            <button type="button" data-text-final-retry hidden>Retry final checks</button>
            <a data-text-live-link hidden href="<?=escape($page)?>" target="_blank" rel="noopener noreferrer">View published page</a>
          </section>
        </section>
      <?php endif; ?>
    </div>
    <?php
}
