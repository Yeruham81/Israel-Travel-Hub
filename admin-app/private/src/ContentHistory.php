<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

/** A historical node is restorable only when its complete new text is uniquely identifiable now. */
function content_history_restore_id(array $entries,array $change): ?int {
    $matches=[];
    foreach ($entries as $id=>$entry) {
        if (($entry[0]??null)===($change['after']??null)&&($entry[1]??null)===($change['tag']??null)&&
            ($entry[2]??null)===($change['region']??null)) $matches[]=$id;
    }
    return count($matches)===1?(int)$matches[0]:null;
}

function content_history_rows(array $snapshot,string $commit,string $page,array $entries): array {
    if (($snapshot['version']??null)!==1||($snapshot['commit']??null)!==$commit||
        !is_array($snapshot['records']??null)||!array_is_list($snapshot['records'])) throw new RuntimeException('Content history is not synchronized.');
    $rows=[];
    foreach ($snapshot['records'] as $record) {
        if (!is_array($record)||!is_string($record['draftCommit']??null)||!preg_match('/^[a-f0-9]{40}$/D',$record['draftCommit'])||
            !is_string($record['recordedAt']??null)||!is_array($record['changes']??null)) throw new RuntimeException('Invalid history record.');
        foreach ($record['changes'] as $change) {
            if (!is_array($change)||($change['page']??null)!==$page) continue;
            if (!is_string($change['before']??null)||!is_string($change['after']??null)||
                !is_string($change['tag']??null)||!in_array($change['region']??null,['main','shared'],true)) throw new RuntimeException('Invalid history change.');
            $rows[]=$change+['draftCommit'=>$record['draftCommit'],'recordedAt'=>$record['recordedAt'],
                'restoreId'=>content_history_restore_id($entries,$change)];
        }
    }
    return $rows;
}

/** A receipt in the verified deployment snapshot proves this draft was published,
 * including when a later site revision contains the same historical receipt. */
function content_history_has_draft(array $snapshot,string $commit,string $draft): bool {
    if (($snapshot['version']??null)!==1||($snapshot['commit']??null)!==$commit||
        !preg_match('/^[a-f0-9]{40}$/D',$commit)||!preg_match('/^[a-f0-9]{40}$/D',$draft)||
        !is_array($snapshot['records']??null)||!array_is_list($snapshot['records'])) return false;
    foreach ($snapshot['records'] as $record) {
        if (is_array($record)&&($record['draftCommit']??null)===$draft&&
            is_array($record['changes']??null)&&count($record['changes'])>0) return true;
    }
    return false;
}

function content_published_draft(string $private,mixed $branch,mixed $draft): ?string {
    if (!is_string($branch)||!preg_match('~^content-draft/[a-f0-9]{32}$~D',$branch)||
        !is_string($draft)||!preg_match('/^[a-f0-9]{40}$/D',$draft)) return null;
    $commit=seo_published_commit($private);
    if ($commit===null) return null;
    try {
        $snapshot=json_decode(seo_read_file($private,'content-history-snapshot.json',8_000_000),true,32,JSON_THROW_ON_ERROR);
        if (is_array($snapshot)&&content_history_has_draft($snapshot,$commit,$draft)&&
            seo_published_commit($private)===$commit) return $commit;
    } catch (RuntimeException|\JsonException $e) {
        // Missing or stale history is not publication evidence.
    }
    return null;
}

function render_content_history(string $private,string $commit,string $page,array $entries,bool $canSave): void {
    ?>
    <details class="panel"><summary>Published content history</summary>
    <?php
    try {
        $snapshot=json_decode(seo_read_file($private,'content-history-snapshot.json',8_000_000),true,32,JSON_THROW_ON_ERROR);
        if (!is_array($snapshot)) throw new RuntimeException('Invalid history snapshot.');
        $rows=content_history_rows($snapshot,$commit,$page,$entries);
        if (seo_published_commit($private)!==$commit) throw new RuntimeException('Deployment changed.');
    } catch (RuntimeException|\JsonException $e) {
        ?><p class="small-muted">History unavailable until a verified deployment.</p></details><?php
        return;
    }
    if (!$rows) { ?><p class="small-muted">No recorded editor changes for this page.</p><?php }
    foreach (array_slice($rows,0,50) as $row): ?>
      <div class="content-history-item">
        <p class="small-muted">Validated <?=escape(substr($row['recordedAt'],0,16))?> UTC ·
          <a href="<?=escape('https://github.com/Yeruham81/Israel-Travel-Hub/commit/'.$row['draftCommit'])?>" target="_blank" rel="noopener noreferrer">Original draft</a></p>
        <p><strong>Before:</strong> <?=escape($row['before'])?></p>
        <p><strong>After:</strong> <?=escape($row['after'])?></p>
        <?php if ($canSave&&$row['restoreId']!==null&&strlen($row['before'])<=8000&&strlen($row['after'])<=8000): ?>
          <button type="button" data-text-restore-id="<?=$row['restoreId']?>" data-text-restore-before="<?=escape($row['before'])?>" data-text-restore-after="<?=escape($row['after'])?>">Restore previous text</button>
        <?php elseif ($canSave): ?><p class="small-muted">Text changed or cannot be uniquely identified; review manually.</p><?php endif; ?>
      </div>
    <?php endforeach;
    if (count($rows)>50||!empty($snapshot['truncated'])) { ?><p class="small-muted">Showing recent history. Earlier records remain in GitHub.</p><?php }
    ?></details><?php
}
