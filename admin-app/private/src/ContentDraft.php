<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

const CONTENT_DRAFT_FILE='content-drafts/request.json';

function content_draft_token(): string {
    $token=config()['github_content_write_token']??'';
    return is_string($token)&&preg_match('/^[A-Za-z0-9_]{20,300}$/D',$token)?$token:'';
}
function content_draft_allowed(array $user): bool {
    return ($user['role']??null)==='owner';
}

/** Reconstruct selected occurrences from the trusted deployment index, not the browser. */
function content_draft_plan(array $index,mixed $current,mixed $groups): array {
    if (!is_string($current)||!isset($index['pages'][$current])||!is_array($groups)||
        !array_is_list($groups)||!$groups||count($groups)>100) throw new RuntimeException('Invalid draft selection.');
    $changes=[];$seen=[];
    foreach ($groups as $group) {
        if (!is_array($group)||!is_int($group['id']??null)||$group['id']<0||
            !is_string($group['original']??null)||!is_string($group['replacement']??null)||
            !in_array($group['scope']??null,['current','all','selected'],true)||
            !is_array($group['pages']??null)||!array_is_list($group['pages'])) throw new RuntimeException('Invalid draft change.');
        $original=$group['original'];$replacement=$group['replacement'];
        if (trim($original)===''||trim($replacement)===''||$original===$replacement||
            strlen($original)>8000||strlen($replacement)>8000||!preg_match('//u',$replacement)||
            preg_match('/[\x00-\x1f\x7f]/',$replacement)||
            preg_replace('/\s+/u',' ',trim($replacement))!==$replacement) throw new RuntimeException('Invalid replacement text.');
        $matches=content_text_matches($index,$current,(string)$group['id'],$original)['matches'];
        $available=array_values(array_unique(array_column($matches,'page')));
        $chosen=$group['pages'];
        foreach ($chosen as $page) if (!is_string($page)||!in_array($page,$available,true)) throw new RuntimeException('Invalid matching page.');
        if (count(array_unique($chosen))!==count($chosen)||!in_array($current,$chosen,true)) throw new RuntimeException('Invalid page selection.');
        if ($group['scope']==='current'&&$chosen!==[$current]) throw new RuntimeException('Invalid current-page scope.');
        if ($group['scope']==='all'&&count($chosen)!==count($available)) throw new RuntimeException('Matching pages changed. Reload.');
        foreach ($matches as $match) {
            if (!in_array($match['page'],$chosen,true)) continue;
            if ($group['scope']!=='all'&&$match['page']===$current&&$match['id']!==$group['id']) continue;
            if ($match['count']!==1) throw new RuntimeException('Repeated text inside one occurrence. Select a longer fragment.');
            $key=$match['page'].':'.$match['id'];
            if (isset($seen[$key])) throw new RuntimeException('Overlapping edits to one text occurrence.');
            $seen[$key]=true;
            $changes[]=['page'=>$match['page'],'id'=>$match['id'],'original'=>$original,'replacement'=>$replacement];
            if (count($changes)>200) throw new RuntimeException('Too many changes in one draft.');
        }
    }
    return ['version'=>1,'baseCommit'=>$index['commit'],'changes'=>$changes];
}

/** The API can create a draft branch only; it cannot update MAIN or arbitrary existing refs. */
function content_draft_request(string $method,string $endpoint,?array $body=null): array {
    $allowed=($method==='GET'&&preg_match('~^/git/(?:ref/heads/main|commits/[a-f0-9]{40})$~D',$endpoint))||
        ($method==='POST'&&in_array($endpoint,['/git/trees','/git/commits','/git/refs'],true));
    $token=content_draft_token();
    if (!$allowed||$token===''||!function_exists('curl_init')) throw new RuntimeException('Content draft connection unavailable.');
    $ch=curl_init('https://api.github.com/repos/Yeruham81/Israel-Travel-Hub'.$endpoint);
    if (!$ch) throw new RuntimeException('Content draft connection unavailable.');
    $response='';
    curl_setopt_array($ch,[
        CURLOPT_CUSTOMREQUEST=>$method,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
        CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>10,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_PROXY=>'',
        CURLOPT_HTTPHEADER=>['Accept: application/vnd.github+json','X-GitHub-Api-Version: 2022-11-28','Authorization: Bearer '.$token,'Content-Type: application/json'],
        CURLOPT_USERAGENT=>'Israel Taxi Travel content drafts',
        CURLOPT_WRITEFUNCTION=>static function($ch,string $chunk) use (&$response): int {
            if (strlen($response)+strlen($chunk)>2_000_000) return 0;
            $response.=$chunk;return strlen($chunk);
        },
    ]);
    if ($body!==null) curl_setopt($ch,CURLOPT_POSTFIELDS,json_encode($body,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES));
    $ok=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);
    if ($ok===false||$status<200||$status>=300) throw new RuntimeException('GitHub draft request was not confirmed. Check GitHub before retrying.');
    $data=json_decode($response,true,32,JSON_THROW_ON_ERROR);
    if (!is_array($data)) throw new RuntimeException('Unexpected GitHub response.');
    return $data;
}
function content_draft_commit(array $plan,string $id,callable $request,callable $deployed): array {
    $base=seo_github_sha($plan['baseCommit']??null);
    if (!preg_match('/^[a-f0-9]{32}$/D',$id)) throw new RuntimeException('Invalid draft reference.');
    $branch='content-draft/'.$id;
    $head=seo_github_sha($request('GET','/git/ref/heads/main')['object']['sha']??null);
    if ($head!==$base||$deployed()!==$base) throw new RuntimeException('MAIN or deployment changed. Reload after deployment.');
    $tree=seo_github_sha($request('GET','/git/commits/'.$base)['tree']['sha']??null);
    $content=json_encode($plan,JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR)."\n";
    if (strlen($content)>1_000_000) throw new RuntimeException('Content draft too large.');
    $newTree=seo_github_sha($request('POST','/git/trees',['base_tree'=>$tree,'tree'=>[
        ['path'=>CONTENT_DRAFT_FILE,'mode'=>'100644','type'=>'blob','content'=>$content],
    ]])['sha']??null);
    $commit=seo_github_sha($request('POST','/git/commits',['message'=>'Content: save text change draft','tree'=>$newTree,'parents'=>[$base]])['sha']??null);
    if (seo_github_sha($request('GET','/git/ref/heads/main')['object']['sha']??null)!==$base||$deployed()!==$base)
        throw new RuntimeException('MAIN or deployment changed. Reload after deployment.');
    $ref=$request('POST','/git/refs',['ref'=>'refs/heads/'.$branch,'sha'=>$commit]);
    if (($ref['ref']??null)!=='refs/heads/'.$branch||seo_github_sha($ref['object']['sha']??null)!==$commit)
        throw new RuntimeException('GitHub draft creation not confirmed. Check GitHub before retrying.');
    return ['branch'=>$branch,'commit'=>$commit];
}
function content_draft_action(array $user,array $input): never {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store, max-age=0');
    if (!content_draft_allowed($user)) {
        audit_access_denied($user,'content');http_response_code(403);
        echo '{"error":"Only the owner may save content drafts."}';exit;
    }
    $lock=null;
    try {
        if (content_draft_token()==='') throw new RuntimeException('Configure the private GitHub content draft connection first.');
        $private=dirname(__DIR__);
        $lockPath=$private.'/content-draft.lock';
        if (is_link($lockPath)) throw new RuntimeException('Draft lock unavailable.');
        $lock=@fopen($lockPath,'c');
        if (!$lock) throw new RuntimeException('Draft lock unavailable.');
        @chmod($lockPath,0600);
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another draft is being saved.');
        $index=content_text_index($private,seo_webroot());
        if (($input['commit']??null)!==$index['commit']) throw new RuntimeException('Published content changed. Reload.');
        $raw=$input['changes']??null;
        if (!is_string($raw)||strlen($raw)>1_000_000) throw new RuntimeException('Invalid draft request.');
        $plan=content_draft_plan($index,$input['current']??null,json_decode($raw,true,16,JSON_THROW_ON_ERROR));
        $result=content_draft_commit($plan,bin2hex(random_bytes(16)),__NAMESPACE__.'\content_draft_request',
            static fn()=>seo_published_commit($private));
        $result['count']=count($plan['changes']);
        $result['audited']=audit_best_effort((int)$user['id'],'content_draft_saved','content',$result['commit'],
            ['branch'=>$result['branch'],'count'=>$result['count'],'base'=>$plan['baseCommit']]);
        echo json_encode($result,JSON_THROW_ON_ERROR);
    } catch (\JsonException $e) {
        http_response_code(409);echo '{"error":"Invalid draft request or GitHub response."}';
    } catch (RuntimeException $e) {
        http_response_code(409);echo json_encode(['error'=>$e->getMessage()],JSON_THROW_ON_ERROR);
    } finally {
        if (is_resource($lock)) {flock($lock,LOCK_UN);fclose($lock);}
    }
    exit;
}
