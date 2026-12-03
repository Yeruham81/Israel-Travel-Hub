<?php
declare(strict_types=1);
namespace ITH\Admin;

const FX_OFFICIAL_URL='https://www.boi.org.il/PublicApi/GetExchangeRates?asXml=false';
const FX_MIRROR_URL='https://www.israel-taxi.com/api/exchange-rates/';
function fx_valid_date(string $date): ?int {
    $d=\DateTimeImmutable::createFromFormat('!Y-m-d',$date,new \DateTimeZone('UTC'));
    return $d&&$d->format('Y-m-d')===$date?$d->getTimestamp():null;
}
function fx_validate(array $rates,int $now,bool $allowExpired=false): array {
    $date=$rates['publishedAt']??null;$checked=$rates['checkedAt']??null;
    if (($rates['sourceId']??null)!=='fx-bank-of-israel'||!is_string($date)||!is_string($checked)||!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/D',$checked)) throw new \RuntimeException('invalid FX timestamps');
    $publication=fx_valid_date($date);$verified=strtotime($checked);
    if ($publication===null||$publication>$now+300||(!$allowExpired&&$now-$publication>604800)||$verified===false||$verified<$publication||$verified>$now+300) throw new \RuntimeException('invalid FX dates');
    $values=[];
    foreach(['USD','EUR'] as $key) {
        $v=$rates['ilsPerUnit'][$key]??null;
        if ((!is_int($v)&&!is_float($v))||!is_finite((float)$v)||$v<=0||$v>=1000) throw new \RuntimeException('invalid FX amount');
        $values[$key]=$v;
    }
    return ['sourceId'=>'fx-bank-of-israel','publishedAt'=>$date,'checkedAt'=>$checked,'ilsPerUnit'=>$values];
}
function fx_official(array $body,int $now): array {
    $rows=$body['exchangeRates']??null;if (!is_array($rows)) throw new \RuntimeException('invalid FX source');
    $values=[];$dates=[];
    foreach(['USD','EUR'] as $key) {
        $matches=array_values(array_filter($rows,static fn($r)=>is_array($r)&&($r['key']??null)===$key));
        if (count($matches)!==1) throw new \RuntimeException('missing or duplicate rate');
        $r=$matches[0];$last=$r['lastUpdate']??null;
        if (($r['unit']??null)!==1||!is_string($last)||strlen($last)<10||strtotime($last)===false) throw new \RuntimeException('invalid observation');
        $dates[]=substr($last,0,10);$values[$key]=$r['currentExchangeRate']??null;
    }
    if ($dates[0]!==$dates[1]) throw new \RuntimeException('inconsistent dates');
    return fx_validate(['sourceId'=>'fx-bank-of-israel','publishedAt'=>$dates[0],'checkedAt'=>gmdate('Y-m-d\TH:i:s\Z',$now),'ilsPerUnit'=>$values],$now);
}
function fx_fetch(string $url): array {
    if (!in_array($url,[FX_OFFICIAL_URL,FX_MIRROR_URL],true)||!function_exists('curl_init')) throw new \RuntimeException('FX transport unavailable');
    $ch=curl_init($url);if ($ch===false) throw new \RuntimeException('FX transport unavailable');
    $body='';
    try {
        curl_setopt_array($ch,[CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_HTTPHEADER=>['Accept: application/json','Cache-Control: no-cache'],CURLOPT_WRITEFUNCTION=>static function($ch,string $part) use (&$body): int {
            if (strlen($body)+strlen($part)>65536) return 0;
            $body.=$part;return strlen($part);
        }]);
        if (curl_exec($ch)===false||(int)curl_getinfo($ch,CURLINFO_HTTP_CODE)!==200) throw new \RuntimeException('FX request failed');
        $data=json_decode($body,true,16,JSON_THROW_ON_ERROR);
        if (!is_array($data)) throw new \RuntimeException('invalid FX response');
        return $data;
    } finally { curl_close($ch); }
}
/** Caller holds the private lock; never overwrite a more recent publication. */
function fx_refresh(string $private,string $root,?callable $fetch=null,?int $now=null): array {
    $now??=time();$fetch??=__NAMESPACE__.'\\fx_fetch';
    $dir=$root.'/data';$target=$dir.'/boi-exchange-rates.json';$lockPath=$private.'/fx-refresh.lock';
    if (is_link($private)||is_link($root)||is_link($dir)||!is_dir($dir)||is_link($target)||is_link($lockPath)) throw new \RuntimeException('unsafe FX path');
    $mask=umask(0077);
    try { $lock=@fopen($lockPath,'c'); } finally { umask($mask); }
    if (!$lock) throw new \RuntimeException('FX lock unavailable');
    try {
        if (!flock($lock,LOCK_EX|LOCK_NB)) return ['outcome'=>'busy','reason'=>'busy'];
        $previous=null;
        if (is_file($target)) {
            $raw=@file_get_contents($target,false,null,0,65537);
            if (!is_string($raw)||strlen($raw)>65536) throw new \RuntimeException('existing FX snapshot unreadable');
            $old=json_decode($raw,true,16,JSON_THROW_ON_ERROR);
            if (!is_array($old)||!is_array($old['rates']??null)) throw new \RuntimeException('existing FX snapshot invalid');
            $previous=fx_validate($old['rates'],$now,true);
        }
        $status='fresh';$outcome='success';$reason='new_publication';
        try { $rates=fx_official($fetch(FX_OFFICIAL_URL),$now); }
        catch (\Throwable $e) {
            $mirror=$fetch(FX_MIRROR_URL);
            if (!in_array($mirror['status']??null,['fresh','cached'],true)||!is_array($mirror['rates']??null)) throw new \RuntimeException('FX fallback invalid');
            $rates=fx_validate($mirror['rates'],$now);$status=$mirror['status'];
            $outcome='partial';$reason='cached_fallback';
        }
        if ($previous!==null&&($rates['publishedAt']<$previous['publishedAt']||($rates['publishedAt']===$previous['publishedAt']&&strtotime($rates['checkedAt'])<strtotime($previous['checkedAt'])))) {
            throw new \RuntimeException('refusing older FX publication');
        }
        $same=$previous!==null&&$previous['publishedAt']===$rates['publishedAt']&&$previous['ilsPerUnit']===$rates['ilsPerUnit'];
        if ($same&&$outcome==='success') $reason='unchanged';
        $json=json_encode(['rates'=>$rates,'status'=>$status],JSON_THROW_ON_ERROR|JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES)."\n";
        $tmp=tempnam($dir,'.fx-');
        if ($tmp===false) throw new \RuntimeException('FX write unavailable');
        try {
            if (dirname($tmp)!==$dir||file_put_contents($tmp,$json)!==strlen($json)||!chmod($tmp,0644)||is_link($target)||!rename($tmp,$target)) throw new \RuntimeException('FX publish failed');
        } finally { if (is_file($tmp)) @unlink($tmp); }
        return ['outcome'=>$outcome,'reason'=>$reason,'publication'=>$rates['publishedAt']];
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
