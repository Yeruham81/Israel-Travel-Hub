<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
require_once __DIR__.'/PriceRegistry.php';
require_once __DIR__.'/SeoPublish.php';

const FARE_REGISTRY_PATH='admin-app/private/src/airport-fares.json';

/** All amounts remain numeric, whole ILS, per vehicle; never accept arbitrary keys. */
function fare_decode_registry(string $raw): array {
    if(strlen($raw)>4096) throw new RuntimeException('Fare registry too large.');
    try {$data=json_decode($raw,true,4,JSON_THROW_ON_ERROR);}
    catch (\JsonException $e) {throw new RuntimeException('Invalid fare registry JSON.');}
    $keys=array_keys(airport_starting_fare_registry());
    preg_match_all('/"([^"\\\\]+)"\s*:/',$raw,$matches);
    if(!is_array($data)||count($data)!==count($keys)||count($matches[1])!==count($keys)
        ||count(array_unique($matches[1]))!==count($keys)||array_diff($keys,array_keys($data))
        ||array_diff(array_keys($data),$keys)) throw new RuntimeException('Invalid fare registry routes.');
    $result=[];
    foreach($keys as $id) {
        $amount=$data[$id];
        if(!is_int($amount)||$amount<100||$amount>15000) throw new RuntimeException('Invalid fare registry amount.');
        $result[$id]=$amount;
    }
    return $result;
}

function fare_encode_registry(array $amounts): string {
    $raw=json_encode((object)$amounts,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
    $raw=preg_replace_callback('/^ +/m',static fn($m)=>str_repeat(' ',intdiv(strlen($m[0]),2)),$raw)."\n";
    fare_decode_registry($raw);
    return $raw;
}

/** Private snapshot comes from the verified static deployment, not the admin code copy. */
function fare_deployed_snapshot(?string $private=null): ?array {
    $private=$private??dirname(__DIR__);
    $commit=seo_published_commit($private);
    $file=$private.'/fare-published-snapshot.json';
    if($commit===null||is_link($file)||!is_file($file)||!is_readable($file)) return null;
    try {
        $raw=@file_get_contents($file,false,null,0,8193);
        if(!is_string($raw)||strlen($raw)>8192) return null;
        $data=json_decode($raw,true,8,JSON_THROW_ON_ERROR);
        if(!is_array($data)||($data['commit']??null)!==$commit||!is_array($data['amounts']??null)
            ||!is_string($data['verified_at']??null)||!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/D',$data['verified_at'])) return null;
        $amounts=fare_decode_registry(json_encode($data['amounts'],JSON_THROW_ON_ERROR));
        if(seo_published_commit($private)!==$commit) return null;
        $snapshot=['commit'=>$commit,'amounts'=>$amounts,'verified_at'=>$data['verified_at']];
        if(($data['public_status']??null)==='failed') $snapshot['public_status']='failed';
        if(($data['public_status']??null)==='verified'&&is_string($data['public_verified_at']??null)
            &&preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/D',$data['public_verified_at'])
            &&$data['public_verified_at'] >= $data['verified_at']) {
            $snapshot['public_status']='verified';$snapshot['public_verified_at']=$data['public_verified_at'];
        }
        return $snapshot;
    } catch (\Throwable $e) {return null;}
}

/** Exact upload target; never infer it from workflow_run's head SHA. */
function fare_deployment_info(?string $private=null): ?array {
    $file=($private??dirname(__DIR__)).'/fare-deploy-target';
    if(is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $raw=@file_get_contents($file,false,null,0,129);
    if(!is_string($raw)||!preg_match('/^([a-f0-9]{40}) ([1-9]\d{0,15}) ([1-9]\d{0,5})\n?$/D',$raw,$m)) return null;
    return ['commit'=>$m[1],'id'=>(int)$m[2],'attempt'=>(int)$m[3]];
}

function fare_publish_allowed(array $user): bool {
    return in_array($user['role']??'', ['owner','admin'],true);
}

/** Changes are a fixed route=>amount map from explicit edits, never a whole untrusted file. */
function fare_publish_plan(array $published,array $submitted,array $baselines): array {
    if(!$submitted||count($submitted)>count($published)||array_diff_key($submitted,$published)
        ||array_diff_key($submitted,$baselines)||array_diff_key($baselines,$submitted)) throw new RuntimeException('Invalid fare selection.');
    $changes=[];
    foreach($submitted as $id=>$value) {
        $amount=fare_amount($value);
        $baseline=fare_amount($baselines[$id]);
        if($published[$id]!==$baseline) throw new RuntimeException('Published fare changed. Reload before saving.');
        if($amount!==$baseline) $changes[$id]=['old'=>$baseline,'new'=>$amount];
    }
    if(!$changes) throw new RuntimeException('No fares changed.');
    return $changes;
}

/** Writes only the canonical data file, from the verified exact MAIN parent. */
function fare_commit_changes(string $expected,array $published,array $changes,callable $request): string {
    $head=seo_github_sha($request('GET','/git/ref/heads/main')['object']['sha']??null);
    if($head!==$expected) throw new RuntimeException('MAIN differs from the verified deployed version. Complete the pending deployment before saving fares.');
    $tree=seo_github_sha($request('GET','/git/commits/'.$head)['tree']['sha']??null);
    $file=$request('GET','/contents/'.FARE_REGISTRY_PATH.'?ref='.$head);
    if(($file['encoding']??null)!=='base64'||!is_string($file['content']??null)||strlen($file['content'])>8192) throw new RuntimeException('Source fare registry unavailable.');
    $raw=base64_decode($file['content'],true);
    if(!is_string($raw)) throw new RuntimeException('Source fare registry invalid.');
    $amounts=fare_decode_registry($raw);
    if($amounts!==$published) throw new RuntimeException('Source fares differ from verified published fares. Reload after deployment.');
    if(!$changes||array_diff_key($changes,$amounts)) throw new RuntimeException('Invalid fare publication plan.');
    foreach($changes as $id=>$change) {
        if(!is_array($change)||($change['old']??null)!==$amounts[$id]||!is_int($change['new']??null)
            ||$change['new']<100||$change['new']>15000||$change['old']===$change['new']) throw new RuntimeException('Invalid fare publication amount.');
        $amounts[$id]=$change['new'];
    }
    $content=fare_encode_registry($amounts);
    $newTree=seo_github_sha($request('POST','/git/trees',['base_tree'=>$tree,'tree'=>[['path'=>FARE_REGISTRY_PATH,'mode'=>'100644','type'=>'blob','content'=>$content]]])['sha']??null);
    $newCommit=seo_github_sha($request('POST','/git/commits',['message'=>'Fares: update airport transfer starting amounts','tree'=>$newTree,'parents'=>[$head]])['sha']??null);
    $updated=$request('PATCH','/git/refs/heads/main',['sha'=>$newCommit,'force'=>false]);
    if(seo_github_sha($updated['object']['sha']??null)!==$newCommit) throw new RuntimeException('GitHub update not confirmed. Check MAIN before retrying.');
    return $newCommit;
}

function fare_publish(array $user,array $input): array {
    if(!fare_publish_allowed($user)) throw new RuntimeException('Only administrators can update fares.');
    if(seo_publish_token()==='') throw new RuntimeException('Configure the private GitHub publishing connection first.');
    $private=dirname(__DIR__);
    // Share the existing SEO publication lock; GitHub additionally rejects non-fast-forward updates.
    $path=$private.'/seo-publish.lock';
    if(is_link($path)) throw new RuntimeException('Publication lock unavailable.');
    $lock=@fopen($path,'c');
    if(!$lock) throw new RuntimeException('Publication lock unavailable.');
    try {
        @chmod($path,0600);
        if(!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another publication is in progress.');
        $snapshot=fare_deployed_snapshot($private);
        if($snapshot===null||($input['published_commit']??null)!==$snapshot['commit']) throw new RuntimeException('Verified fare deployment unavailable or changed. Reload after deployment.');
        $submitted=$input['amounts']??null;$baselines=$input['baselines']??null;
        if(!is_array($submitted)||!is_array($baselines)) throw new RuntimeException('Invalid fare selection.');
        $changes=fare_publish_plan($snapshot['amounts'],$submitted,$baselines);
        if(seo_published_commit($private)!==$snapshot['commit']) throw new RuntimeException('Deployment in progress. Reload after deployment.');
        $request=static function(string $method,string $endpoint,?array $body=null): array {
            try {return seo_github_request($method,$endpoint,$body);}
            catch (\Throwable $e) {
                technical_event('fare_publication_request');
                throw new RuntimeException('GitHub fare publication request was not confirmed. Check the current publication before retrying.');
            }
        };
        $commit=fare_commit_changes($snapshot['commit'],$snapshot['amounts'],$changes,$request);
        return ['commit'=>$commit,'changes'=>$changes];
    } finally {flock($lock,LOCK_UN);fclose($lock);}
}
