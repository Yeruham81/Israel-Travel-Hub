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
    if ($item === null) throw new \RuntimeException('Unknown airport transfer destination.');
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
