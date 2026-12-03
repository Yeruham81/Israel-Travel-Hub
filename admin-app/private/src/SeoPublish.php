<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
require_once __DIR__.'/SeoInventory.php';

const SEO_REGISTRY_PATH='src/data/seo-overrides.json';
const SEO_GITHUB_REPO='https://api.github.com/repos/Yeruham81/Israel-Travel-Hub';

function seo_publish_token(): string {
    $token=config()['github_seo_write_token']??'';
    return is_string($token)&&preg_match('/^[A-Za-z0-9_]{20,255}$/D',$token)?$token:'';
}
function seo_published_commit(?string $private=null): ?string {
    $file=($private??dirname(__DIR__)).'/seo-published-commit';
    if (is_link($file)||!is_file($file)||!is_readable($file)) return null;
    $sha=trim((string)@file_get_contents($file,false,null,0,100));
    return preg_match('/^[a-f0-9]{40}$/D',$sha)?$sha:null;
}
function seo_publish_allowed(array $user): bool {
    return in_array($user['role']??'', ['owner','admin'],true);
}
function seo_metadata_fingerprint(array $data): string {
    $keys=['title','description','og_title','og_description','og_image','robots','googlebot','canonical'];
    return hash('sha256',json_encode(array_intersect_key($data,array_flip($keys)),JSON_THROW_ON_ERROR));
}
function seo_publish_plan(string $root,array $data,array $input): array {
    $changes=[];
    foreach (['title'=>140,'description'=>160,'og_title'=>140,'og_description'=>160] as $key=>$max) {
        $value=$input[$key]??null;
        if (!is_string($value)||!preg_match('//u',$value)) throw new RuntimeException('Invalid SEO text.');
        $value=seo_text($value);
        if ($value===($data[$key][0]??'') && count($data[$key])===1) continue;
        if ($value===''||preg_match('/[\x00-\x1f\x7f]/',$value)||seo_preview_length($value)>$max) {
            throw new RuntimeException('Enter nonempty SEO text within the publishing limits (title 140, description 160 characters).');
        }
        $changes[$key]=$value;
    }
    foreach (['title'=>'og_title','description'=>'og_description'] as $key=>$og) {
        if (isset($changes[$key])&&!isset($changes[$og])&&isset($data[$og][0])&&$data[$og][0]!=='') $changes[$og]=$data[$og][0];
    }
    $image=$input['og_image']??'';
    if (!is_string($image)) throw new RuntimeException('Invalid social image.');
    if ($image!==''&&$image!==($data['og_image'][0]??'')) {
        $url=seo_existing_image_url($root,$image);
        if ($url===null||!preg_match('~^https://www\.israel-taxi\.com/(?:images|assets)/~D',$url)) throw new RuntimeException('Choose an existing published image.');
        $changes['og_image']=substr($url,strlen(SEO_PUBLIC_ORIGIN));
    }
    if (($input['robots']??'')!=='') throw new RuntimeException('Robots changes require separate sitemap and indexing review.');
    foreach (['title','description','og_title','og_description','og_image','robots'] as $key) {
        if (count($data[$key])>1) throw new RuntimeException('Resolve duplicate tags in source before publishing.');
    }
    return $changes;
}
function seo_registry_content(array $registry,string $path,array $changes): string {
    $allowed=['title','description','og_title','og_description','og_image'];
    foreach ($registry as $key=>$fields) {
        if (!is_string($key)||!seo_page_path($key)||!is_array($fields)||!$fields) throw new RuntimeException('Invalid source SEO registry.');
        foreach ($fields as $field=>$value) if (!in_array($field,$allowed,true)||!is_string($value)||trim($value)==='') throw new RuntimeException('Invalid source SEO registry field.');
    }
    if (!seo_page_path($path)||array_diff(array_keys($changes),$allowed)) throw new RuntimeException('Invalid SEO publication plan.');
    $registry[$path]=array_replace($registry[$path]??[],$changes);
    ksort($registry,SORT_STRING);
    foreach ($registry as &$fields) ksort($fields,SORT_STRING);
    unset($fields);
    $json=json_encode((object)$registry,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    return preg_replace_callback('/^ +/m',static fn($m)=>str_repeat(' ',intdiv(strlen($m[0]),2)),$json)."\n";
}
function seo_github_request(string $method,string $endpoint,?array $body=null): array {
    $token=seo_publish_token();
    if ($token===''||!function_exists('curl_init')) throw new RuntimeException('SEO publishing connection is not configured.');
    if (!preg_match('~^/(?:git/(?:ref/heads/main|refs/heads/main|commits(?:/[a-f0-9]{40})?|trees)|contents/(?:src/data/seo-overrides\.json|admin-app/private/src/airport-fares\.json)\?ref=[a-f0-9]{40})$~D',$endpoint)) throw new RuntimeException('Unsupported GitHub request.');
    $ch=curl_init(SEO_GITHUB_REPO.$endpoint);
    if (!$ch) throw new RuntimeException('GitHub request unavailable.');
    $response='';$limit=2_000_000;
    curl_setopt_array($ch,[
        CURLOPT_CUSTOMREQUEST=>$method,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
        CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>8,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_PROXY=>'',
        CURLOPT_HTTPHEADER=>['Accept: application/vnd.github+json','X-GitHub-Api-Version: 2022-11-28','Authorization: Bearer '.$token,'Content-Type: application/json'],
        CURLOPT_USERAGENT=>'Israel Taxi Travel SEO publisher',
        CURLOPT_WRITEFUNCTION=>static function($ch,string $chunk) use (&$response,$limit): int {
            if (strlen($response)+strlen($chunk)>$limit) return 0;
            $response.=$chunk;return strlen($chunk);
        },
    ]);
    if ($body!==null) curl_setopt($ch,CURLOPT_POSTFIELDS,json_encode($body,JSON_THROW_ON_ERROR|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE));
    $ok=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
    if ($ok===false||$status<200||$status>=300) throw new RuntimeException('GitHub request was not confirmed (HTTP '.$status.'). Review GitHub before retrying.');
    try { $data=json_decode($response,true,128,JSON_THROW_ON_ERROR); } catch (\JsonException $e) { throw new RuntimeException('Unexpected GitHub response.'); }
    if (!is_array($data)) throw new RuntimeException('Unexpected GitHub response.');
    return $data;
}
function seo_github_sha(mixed $value): string {
    if (!is_string($value)||!preg_match('/^[a-f0-9]{40}$/D',$value)) throw new RuntimeException('Unexpected GitHub commit reference.');
    return $value;
}
/** A non-force ref update from the exact deployed parent cannot overwrite concurrent MAIN changes. */
function seo_commit_changes(string $expected,string $path,array $changes,callable $request): string {
    $head=seo_github_sha($request('GET','/git/ref/heads/main')['object']['sha']??null);
    if ($head!==$expected) throw new RuntimeException('MAIN differs from the verified deployed version. Complete the pending deployment before publishing SEO.');
    $commit=$request('GET','/git/commits/'.$head);
    $tree=seo_github_sha($commit['tree']['sha']??null);
    $file=$request('GET','/contents/'.SEO_REGISTRY_PATH.'?ref='.$head);
    if (($file['encoding']??null)!=='base64'||!is_string($file['content']??null)) throw new RuntimeException('SEO registry is unavailable.');
    $raw=base64_decode($file['content'],true);
    if (!is_string($raw)||strlen($raw)>1_000_000) throw new RuntimeException('Invalid SEO registry size.');
    try { $registry=json_decode($raw,true,128,JSON_THROW_ON_ERROR); } catch (\JsonException $e) { throw new RuntimeException('Invalid SEO registry JSON.'); }
    if (!is_array($registry)||($registry!==[]&&array_is_list($registry))) throw new RuntimeException('Invalid SEO registry.');
    $content=seo_registry_content($registry,$path,$changes);
    if ($content===$raw) throw new RuntimeException('No source changes to publish.');
    $newTree=seo_github_sha($request('POST','/git/trees',['base_tree'=>$tree,'tree'=>[['path'=>SEO_REGISTRY_PATH,'mode'=>'100644','type'=>'blob','content'=>$content]]])['sha']??null);
    $newCommit=seo_github_sha($request('POST','/git/commits',['message'=>'SEO: update metadata for '.$path,'tree'=>$newTree,'parents'=>[$head]])['sha']??null);
    $updated=$request('PATCH','/git/refs/heads/main',['sha'=>$newCommit,'force'=>false]);
    if (seo_github_sha($updated['object']['sha']??null)!==$newCommit) throw new RuntimeException('GitHub update not confirmed. Review MAIN before retrying.');
    return $newCommit;
}
function seo_publish(array $user,array $input): string {
    if (!seo_publish_allowed($user)) throw new RuntimeException('Only administrators can publish SEO changes.');
    if (seo_publish_token()==='') throw new RuntimeException('Configure the private GitHub SEO publishing connection first.');
    $private=dirname(__DIR__);$lockPath=$private.'/seo-publish.lock';
    if (is_link($lockPath)) throw new RuntimeException('SEO publishing lock unavailable.');
    $lock=@fopen($lockPath,'c');
    if (!$lock) throw new RuntimeException('SEO publishing lock unavailable.');
    try {
        @chmod($lockPath,0600);
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another SEO publication is in progress.');
        $expected=seo_published_commit($private);
        if ($expected===null||($input['published_commit']??null)!==$expected) throw new RuntimeException('Verified deployment changed or is unavailable. Reload after deployment.');
        $root=seo_webroot();$path=$input['page_path']??'';
        if (!is_string($path)) throw new RuntimeException('Invalid page path.');
        $paths=seo_sitemap_paths($root);$data=seo_published_page($root,$path,$paths);
        $fingerprint=$input['baseline']??null;
        if (!is_string($fingerprint)||!hash_equals(seo_metadata_fingerprint($data),$fingerprint)) throw new RuntimeException('Published metadata changed. Reload this page.');
        $changes=seo_publish_plan($root,$data,$input);
        if (!$changes) throw new RuntimeException('No SEO fields changed.');
        if (seo_published_commit($private)!==$expected) throw new RuntimeException('A deployment is in progress. Reload after deployment.');
        return seo_commit_changes($expected,$path,$changes,'ITH\\Admin\\seo_github_request');
    } finally { flock($lock,LOCK_UN);fclose($lock); }
}
