<?php
declare(strict_types=1);
namespace ITH\Admin;

/**
 * Explicit, closed allowlist of edit-ready values.
 *
 * Layout, route structure, and published fallback amounts are owned by
 * airport-fares.json in this directory, also imported by transport-basics.ts.
 * The admin never executes arbitrary
 * content, changes markup, or modifies files in public_html.
 *
 * CI checks that these baseline amounts exactly match the current website.
 */
function airport_starting_fare_registry(): array {
    $file=__DIR__.'/airport-fares.json';
    $raw=is_file($file)&&!is_link($file)?file_get_contents($file,false,null,0,4097):false;
    if(!is_string($raw)||strlen($raw)>4096) throw new \RuntimeException('Airport fare registry unavailable.');
    try {$amounts=json_decode($raw,true,4,JSON_THROW_ON_ERROR);}
    catch (\Throwable $e) {throw new \RuntimeException('Airport fare registry invalid.');}
    $catalog = [
        'tel-aviv' => ['label' => 'Tel Aviv & Jaffa', 'amount' => $amounts['tel-aviv'] ?? null, 'path' => '/travel-blog/ben-gurion-airport-to-tel-aviv/'],
        'jerusalem' => ['label' => 'Jerusalem', 'amount' => $amounts['jerusalem'] ?? null, 'path' => '/travel-blog/ben-gurion-airport-to-jerusalem/'],
        'haifa' => ['label' => 'Haifa', 'amount' => $amounts['haifa'] ?? null, 'path' => '/travel-blog/ben-gurion-airport-to-haifa/'],
        'dead-sea' => ['label' => 'Ein Bokek · Dead Sea', 'amount' => $amounts['dead-sea'] ?? null, 'path' => '/travel-blog/ben-gurion-airport-to-ein-bokek/'],
        'raanana' => ['label' => 'Ra’anana', 'amount' => $amounts['raanana'] ?? null, 'path' => '/airport-transfers/'],
        'herzliya' => ['label' => 'Herzliya', 'amount' => $amounts['herzliya'] ?? null, 'path' => '/airport-transfers/'],
        'netanya' => ['label' => 'Netanya', 'amount' => $amounts['netanya'] ?? null, 'path' => '/airport-transfers/'],
        'ashdod' => ['label' => 'Ashdod', 'amount' => $amounts['ashdod'] ?? null, 'path' => '/airport-transfers/'],
        'caesarea' => ['label' => 'Caesarea', 'amount' => $amounts['caesarea'] ?? null, 'path' => '/airport-transfers/'],
        'nazareth' => ['label' => 'Nazareth', 'amount' => $amounts['nazareth'] ?? null, 'path' => '/airport-transfers/'],
        'eilat' => ['label' => 'Eilat', 'amount' => $amounts['eilat'] ?? null, 'path' => '/airport-transfers/'],
    ];
    if(!is_array($amounts)||count($amounts)!==count($catalog)||array_diff_key($amounts,$catalog)||array_diff_key($catalog,$amounts)) throw new \RuntimeException('Airport fare registry route set invalid.');
    foreach($catalog as $r) if(!is_int($r['amount'])||$r['amount']<100||$r['amount']>15000) throw new \RuntimeException('Airport fare registry amount invalid.');
    return $catalog;
}

function fare_record(string $id): array {
    $item = airport_starting_fare_registry()[$id] ?? null;
    if ($item === null) throw new \RuntimeException('This price field is not approved for editing.');
    return $item;
}

function fare_amount($amount): int {
    if (!is_string($amount) || !preg_match('/^[1-9]\d{1,4}$/D', $amount)) {
        throw new \RuntimeException('Enter a whole number of NIS without a currency symbol.');
    }
    $value = (int) $amount;
    if ($value < 100 || $value > 15000) throw new \RuntimeException('The permitted starting-fare range is ₪100–₪15,000.');
    return $value;
}

function save_fare_draft(int $actor, string $id, int $amount, int $expectedVersion): void {
    $registry = fare_record($id);
    if ($amount === (int)$registry['amount']) {
        throw new \RuntimeException('The proposed price matches the currently published starting fare.');
    }
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $q = $pdo->prepare('SELECT proposed_amount, version FROM admin_fare_changes WHERE route_id = ? FOR UPDATE');
        $q->execute([$id]);
        $previous = $q->fetch();
        $actualVersion = $previous ? (int)$previous['version'] : 0;
        if ($actualVersion !== $expectedVersion) throw new \RuntimeException('This price was modified in another session. Reload the page and review the latest value.');
        $save = $pdo->prepare(
            'INSERT INTO admin_fare_changes (route_id, baseline_amount, proposed_amount, state, updated_by, version)
             VALUES (?, ?, ?, "draft", ?, 1)
             ON DUPLICATE KEY UPDATE baseline_amount=VALUES(baseline_amount), proposed_amount=VALUES(proposed_amount),
             state="draft", updated_by=VALUES(updated_by), approved_by=NULL, approved_at=NULL, version=version+1'
        );
        $save->execute([$id, $registry['amount'], $amount, $actor]);
        audit($actor, 'save_draft', 'pricing', $id, [
            'published_baseline' => $registry['amount'],
            'previous_proposal' => $previous ? (int)$previous['proposed_amount'] : null,
            'proposed_amount' => $amount,
        ]);
        $pdo->commit();
    } catch (\Throwable $error) {
        $pdo->rollBack();
        throw $error;
    }
}

function approve_fare_draft(int $actor, string $id, int $expectedVersion): void {
    if ($expectedVersion < 1) throw new \RuntimeException('No price change to approve.');
    $baseline = fare_record($id);
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $q = $pdo->prepare('SELECT * FROM admin_fare_changes WHERE route_id = ? FOR UPDATE');
        $q->execute([$id]);
        $record = $q->fetch();
        if (!$record || (int)$record['version'] !== $expectedVersion || $record['state'] !== 'draft') {
            throw new \RuntimeException('Draft changed or is no longer pending. Reload before approving.');
        }
        if ((int)$record['baseline_amount'] !== (int)$baseline['amount']) {
            throw new \RuntimeException('The published code baseline changed. Reconcile the draft against the current website before approval.');
        }
        $pdo->prepare('UPDATE admin_fare_changes SET state="approved", approved_by=?, approved_at=UTC_TIMESTAMP(), version=version+1 WHERE route_id=?')
            ->execute([$actor, $id]);
        audit($actor, 'approve_for_export', 'pricing', $id, [
            'published_baseline' => $baseline['amount'], 'approved_amount' => (int)$record['proposed_amount'],
            'note' => 'Approved for reviewed static-build export, NOT yet live.',
        ]);
        $pdo->commit();
    } catch (\Throwable $error) {
        $pdo->rollBack();
        throw $error;
    }
}

function export_approved_fares(array $user): never {
    require_permission($user, 'pricing');
    if (!in_array((string)$user['role'], ['owner','admin'], true)) {
        throw new \RuntimeException('Only the owner or an administrator may export approved fare changes.');
    }
    $registry = airport_starting_fare_registry();
    $rows = query_all('SELECT route_id, baseline_amount, proposed_amount FROM admin_fare_changes WHERE state = "approved" ORDER BY route_id');
    $changes = [];
    foreach ($rows as $row) {
        $id = (string)$row['route_id'];
        $reference = fare_record($id);
        // An earlier approved amount may already have reached GitHub source.
        // Do not export it twice or claim the deployment itself succeeded.
        if ((int)$row['proposed_amount'] === (int)$reference['amount']) continue;
        if ((int)$row['baseline_amount'] !== (int)$reference['amount']) {
            throw new \RuntimeException('Fare baseline differs from the site source. Export stopped for review.');
        }
        $changes[] = [
            'route_id' => $id,
            'baseline_amount' => $reference['amount'],
            'amount' => (int)$row['proposed_amount'],
            'currency' => 'ILS',
            'basis' => 'per_vehicle',
        ];
    }
    audit((int)$user['id'], 'export_approved', 'pricing', null, ['records' => count($changes)]);
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="ith-airport-fares-approved.json"');
    header('Cache-Control: no-store');
    echo json_encode([
        'format' => 'ith-admin-airport-starting-fares-v1',
        'generated_at' => gmdate('c'),
        'note' => 'This is an approved change set, not a live site update. Review and validate it in GitHub before building.',
        'records' => $changes,
    ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit;
}


function render_pricing(array $user): void {
    $catalog = airport_starting_fare_registry();
    $stored = query_all('SELECT route_id,baseline_amount,proposed_amount,state,version,updated_at,approved_at FROM admin_fare_changes');
    $changes = [];
    foreach ($stored as $row) $changes[(string)$row['route_id']] = $row;
    $canApprove = in_array((string)$user['role'], ['owner','admin'], true);
    ?>
    <div class="notice-strip"><strong>Data-only editor</strong><span> Change an existing published starting fare without changing page layout, design or route structure. Approval creates a reviewed export; it does not update the website automatically.</span></div>
    <section class="panel">
      <div class="panel-heading">
        <h2>Airport transfer starting prices · ILS per vehicle</h2>
        <?php if ($canApprove): ?><a href="/admin/?export=pricing">Export approved changes</a><?php endif; ?>
      </div>
      <p class="muted">Weekday one-way starting fares, up to four passengers. The current published values below come from the website's GitHub data registry. All other text, pricing conditions, and the layout remain fixed.</p>
      <div class="table-scroll"><table>
        <thead><tr><th>Destination / guide</th><th>Published value</th><th>Proposed value</th><th>Review state</th><th>Actions</th></tr></thead>
        <tbody>
        <?php foreach ($catalog as $id => $rate):
          $draft = $changes[$id] ?? null;
          $current = (int)$rate['amount'];
          $proposed = $draft ? (int)$draft['proposed_amount'] : null;
          $version = $draft ? (int)$draft['version'] : 0;
          $appliedToSource = $draft && $draft['state'] === 'approved' && $proposed === $current;
          $stale = $draft && !$appliedToSource && (int)$draft['baseline_amount'] !== $current;
        ?>
        <tr>
          <td><strong><?=escape($rate['label'])?></strong><small style="display:block"><code><?=escape($id)?></code> · <a href="<?=escape($rate['path'])?>" target="_blank" rel="noopener noreferrer">Guide ↗</a></small></td>
          <td>₪<?=number_format($current)?></td>
          <td><?= $proposed === null ? '—' : '₪' . number_format($proposed) ?></td>
          <td><span class="status"><?= $appliedToSource ? 'Merged into source · check deployment' : ($stale ? 'Source changed — review required' : escape((string)($draft['state'] ?? 'Unchanged'))) ?></span>
          <?php if ($draft): ?><small style="display:block"><?=escape(israel_time((string)$draft['updated_at']))?></small><?php endif; ?></td>
          <td>
            <form method="post" class="inline-form">
              <?=csrf_field()?>
              <input type="hidden" name="action" value="save_fare">
              <input type="hidden" name="route_id" value="<?=escape($id)?>">
              <input type="hidden" name="version" value="<?=$version?>">
              <label><span class="sr-only">New amount for <?=escape($rate['label'])?></span>
              <input type="number" name="amount" min="100" max="15000" step="1" value="<?=$proposed ?? $current?>" required aria-label="New amount in NIS for <?=escape($rate['label'])?>"></label>
              <button class="secondary" type="submit">Save draft</button>
            </form>
            <?php if ($canApprove && $draft && $draft['state'] === 'draft' && !$stale): ?>
              <form method="post" class="inline-form">
                <?=csrf_field()?>
                <input type="hidden" name="action" value="approve_fare">
                <input type="hidden" name="route_id" value="<?=escape($id)?>">
                <input type="hidden" name="version" value="<?=$version?>">
                <button type="submit" class="secondary">Approve for export</button>
              </form>
            <?php endif; ?>
          </td>
        </tr>
        <?php endforeach; ?>
        </tbody>
      </table></div>
    </section>
    <section class="panel">
      <h2>Publishing safeguards</h2>
      <p class="muted">All edits are stored as drafts with revision numbers and audit records. Owner/admin approval only prepares a JSON change set. A separate GitHub validation and deployment must apply the change and confirm the new price on the site. This panel cannot edit regulated taxi-meter tariffs, arbitrary text or React components.</p>
    </section>
    <?php
}
