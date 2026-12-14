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

/** Restricted draft writes and trusted workflow dispatches; PHP never writes MAIN directly. */
function content_draft_request(string $method,string $endpoint,?array $body=null): array {
    $allowed=($method==='GET'&&preg_match('~^/git/(?:ref/heads/main|commits/[a-f0-9]{40})$~D',$endpoint))||
        ($method==='POST'&&in_array($endpoint,['/git/trees','/git/commits','/git/refs'],true));
    if ($method==='GET'&&preg_match('~^/git/ref/heads/content-(?:draft|review)/[a-f0-9]{32}$~D',$endpoint)) $allowed=true;
    if ($method==='GET'&&in_array($endpoint,['/actions/workflows/validate-content-draft.yml/runs?branch=main&event=workflow_dispatch&per_page=100','/actions/workflows/prepare-content-review.yml/runs?branch=main&event=workflow_dispatch&per_page=100'],true)) $allowed=true;
    if ($method==='POST'&&in_array($endpoint,['/actions/workflows/validate-content-draft.yml/dispatches','/actions/workflows/prepare-content-review.yml/dispatches'],true)) $allowed=true;
    if ($method==='GET'&&preg_match('~^/actions/workflows/full-project-validation\.yml/runs\?branch=content-review%2F[a-f0-9]{32}&event=workflow_dispatch&per_page=20$~D',$endpoint)) $allowed=true;
    if ($method==='GET'&&in_array($endpoint,[
        '/actions/workflows/publish-content-review.yml/runs?branch=main&event=workflow_dispatch&per_page=100',
        '/actions/workflows/full-project-validation.yml/runs?branch=main&event=workflow_dispatch&per_page=100',
        '/actions/workflows/deploy-hostinger-premium.yml/runs?branch=main&event=workflow_run&per_page=100',
    ],true)) $allowed=true;
    if ($method==='POST'&&in_array($endpoint,[
        '/actions/workflows/publish-content-review.yml/dispatches',
        '/actions/workflows/full-project-validation.yml/dispatches',
    ],true)) $allowed=true;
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
    if ($status===204&&$method==='POST'&&str_ends_with($endpoint,'/dispatches')) return [];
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

/** Bind every validation lookup to one immutable draft and its original MAIN parent. */
function content_draft_identity(mixed $branch,mixed $commit,callable $request): array {
    if (!is_string($branch)||!preg_match('~^content-draft/[a-f0-9]{32}$~D',$branch))
        throw new RuntimeException('Invalid draft branch.');
    $commit=seo_github_sha($commit);
    $ref=$request('GET','/git/ref/heads/'.$branch);
    if (($ref['ref']??null)!=='refs/heads/'.$branch||seo_github_sha($ref['object']['sha']??null)!==$commit)
        throw new RuntimeException('Draft branch changed.');
    $data=$request('GET','/git/commits/'.$commit);
    if (!is_array($data['parents']??null)||count($data['parents'])!==1)
        throw new RuntimeException('Invalid draft parent.');
    return ['branch'=>$branch,'commit'=>$commit,'base'=>seo_github_sha($data['parents'][0]['sha']??null)];
}
function content_draft_run_status(array $identity,array $response,string $prefix='Content draft '): array {
    $title=$prefix.$identity['branch'].' @ '.$identity['commit'];
    $runs=$response['workflow_runs']??null;
    if (!is_array($runs)) throw new RuntimeException('Validation runs unavailable.');
    $matched=[];
    foreach ($runs as $run) {
        if (!is_array($run)||($run['display_title']??null)!==$title||
            ($run['head_sha']??null)!==$identity['base']||($run['head_branch']??null)!=='main'||
            ($run['event']??null)!=='workflow_dispatch'||!is_int($run['id']??null)||$run['id']<1) continue;
        $matched[]=$run;
    }
    if (!$matched) return ['status'=>'not_found','conclusion'=>null,'run_id'=>null];
    usort($matched,static fn($a,$b)=>$b['id']<=>$a['id']);
    $run=$matched[0];$status=$run['status']??null;
    if (!in_array($status,['queued','in_progress','completed','waiting','requested','pending'],true))
        throw new RuntimeException('Unknown validation status.');
    $conclusion=$status==='completed'?($run['conclusion']??null):null;
    if ($status==='completed'&&!in_array($conclusion,['success','failure','cancelled','skipped','timed_out','action_required','neutral','stale','startup_failure'],true))
        throw new RuntimeException('Unknown validation result.');
    return ['status'=>$status,'conclusion'=>$conclusion,'run_id'=>$run['id']];
}
function content_draft_retryable(array $result): bool {
    return ($result['status']??null)==='not_found'||(($result['status']??null)==='completed'&&
        in_array($result['conclusion']??null,['failure','cancelled','timed_out','startup_failure'],true));
}
function content_draft_validation(array $identity,bool $dispatch,callable $request,callable $deployed): array {
    $head=seo_github_sha($request('GET','/git/ref/heads/main')['object']['sha']??null);
    $fresh=$head===$identity['base']&&$deployed()===$identity['base'];
    $runs=$request('GET','/actions/workflows/validate-content-draft.yml/runs?branch=main&event=workflow_dispatch&per_page=100');
    $result=content_draft_run_status($identity,$runs);
    $result['fresh']=$fresh;
    if (!$dispatch) return $result;
    if (!$fresh) throw new RuntimeException('MAIN or deployment changed. Create a new draft.');
    if (!content_draft_retryable($result)) return $result;
    $request('POST','/actions/workflows/validate-content-draft.yml/dispatches',[
        'ref'=>'main','inputs'=>['draft_branch'=>$identity['branch'],'draft_sha'=>$identity['commit']],
    ]);
    return ['status'=>'requested','conclusion'=>null,'run_id'=>null,'fresh'=>true];
}
function content_draft_validation_action(array $user,array $input,bool $dispatch): never {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store, max-age=0');
    if (!content_draft_allowed($user)) {
        audit_access_denied($user,'content');http_response_code(403);
        echo '{"error":"Only the owner may validate content drafts."}';exit;
    }
    $lock=null;
    try {
        $private=dirname(__DIR__);
        if (!$dispatch) {
            $published=content_published_draft($private,$input['branch']??null,$input['draft_commit']??null);
            if ($published!==null) {
                echo json_encode(['published'=>true,'deployed_commit'=>$published],JSON_THROW_ON_ERROR);
                exit;
            }
        }
        if ($dispatch) {
            $lockPath=$private.'/content-validation.lock';
            if (is_link($lockPath)) throw new RuntimeException('Validation lock unavailable.');
            $lock=@fopen($lockPath,'c');
            if (!$lock) throw new RuntimeException('Validation lock unavailable.');
            @chmod($lockPath,0600);
            if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another validation request is in progress.');
        }
        $request=__NAMESPACE__.'\content_draft_request';
        $identity=content_draft_identity($input['branch']??null,$input['draft_commit']??null,$request);
        // Avoid duplicate dispatch while GitHub's newly created run is not visible in its list.
        $key=$identity['commit'];
        $recent=(int)($_SESSION['content_validation_requested'][$key]??0);
        if ($dispatch&&$recent>time()-120) $dispatch=false;
        $result=content_draft_validation($identity,$dispatch,$request,static fn()=>seo_published_commit($private));
        if ($dispatch&&$result['status']==='requested') {
            $_SESSION['content_validation_requested']=array_filter($_SESSION['content_validation_requested']??[],static fn($at)=>is_int($at)&&$at>time()-600);
            $_SESSION['content_validation_requested'][$key]=time();
            audit_best_effort((int)$user['id'],'content_validation_requested','content',$key,['branch'=>$identity['branch']]);
        }
        if ($result['status']==='completed'&&$result['conclusion']==='success') {
            $result['review']=content_review_status($identity,$request);
        }
        echo json_encode($result,JSON_THROW_ON_ERROR);
    } catch (RuntimeException|\JsonException $e) {
        http_response_code(409);echo json_encode(['error'=>$e->getMessage()],JSON_THROW_ON_ERROR);
    } finally {
        if (is_resource($lock)) {flock($lock,LOCK_UN);fclose($lock);}
    }
    exit;
}

/** Only a successful, still-current validation may be prepared for explicit review. */
function content_review_plan(array $identity,array $validation,mixed $approvedRun): array {
    if (($validation['fresh']??false)!==true||($validation['status']??null)!=='completed'||
        ($validation['conclusion']??null)!=='success'||!is_int($validation['run_id']??null)||
        !is_string($approvedRun)||!preg_match('/^[1-9][0-9]{0,15}$/D',$approvedRun)||
        (string)$validation['run_id']!==$approvedRun) throw new RuntimeException('A fresh successful validation is required.');
    return ['ref'=>'main','inputs'=>['draft_branch'=>$identity['branch'],'draft_sha'=>$identity['commit'],
        'validation_run_id'=>$approvedRun]];
}
function content_review_status(array $identity,callable $request): array {
    $runs=$request('GET','/actions/workflows/prepare-content-review.yml/runs?branch=main&event=workflow_dispatch&per_page=100');
    return content_draft_run_status($identity,$runs,'Content review ');
}
function content_review_action(array $user,array $input): never {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store, max-age=0');
    if (!content_draft_allowed($user)) {
        audit_access_denied($user,'content');http_response_code(403);
        echo '{"error":"Only the owner may approve a content review."}';exit;
    }
    $lock=null;
    try {
        $private=dirname(__DIR__);$lockPath=$private.'/content-review.lock';
        if (is_link($lockPath)) throw new RuntimeException('Review lock unavailable.');
        $lock=@fopen($lockPath,'c');
        if (!$lock) throw new RuntimeException('Review lock unavailable.');
        @chmod($lockPath,0600);
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another review is being requested.');
        $request=__NAMESPACE__.'\content_draft_request';
        $identity=content_draft_identity($input['branch']??null,$input['draft_commit']??null,$request);
        $validation=content_draft_validation($identity,false,$request,static fn()=>seo_published_commit($private));
        $plan=content_review_plan($identity,$validation,$input['validation_run_id']??null);
        $result=content_review_status($identity,$request);
        $key=$identity['commit'];
        $recent=(int)($_SESSION['content_review_requested'][$key]??0);
        if (content_draft_retryable($result)&&$recent<=time()-120) {
            $request('POST','/actions/workflows/prepare-content-review.yml/dispatches',$plan);
            $_SESSION['content_review_requested']=array_filter($_SESSION['content_review_requested']??[],static fn($at)=>is_int($at)&&$at>time()-600);
            $_SESSION['content_review_requested'][$key]=time();
            $result=['status'=>'requested','conclusion'=>null,'run_id'=>null];
            audit_best_effort((int)$user['id'],'content_review_requested','content',$key,
                ['branch'=>$identity['branch'],'validation_run_id'=>$validation['run_id']]);
        }
        echo json_encode($result,JSON_THROW_ON_ERROR);
    } catch (RuntimeException|\JsonException $e) {
        http_response_code(409);echo json_encode(['error'=>$e->getMessage()],JSON_THROW_ON_ERROR);
    } finally {
        if (is_resource($lock)) {flock($lock,LOCK_UN);fclose($lock);}
    }
    exit;
}


/** Find only a completed or active run for the exact workflow, branch and commit. */
function content_publication_run(array $response,string $sha,string $branch,string $event,?string $title=null): array {
    if (!is_array($response['workflow_runs']??null)) throw new RuntimeException('Publication checks unavailable.');
    $runs=[];
    foreach ($response['workflow_runs'] as $run) {
        if (!is_array($run)||($run['head_sha']??null)!==$sha||($run['head_branch']??null)!==$branch||
            ($run['event']??null)!==$event||($title!==null&&($run['display_title']??null)!==$title)||
            !is_int($run['id']??null)||$run['id']<1) continue;
        $runs[]=$run;
    }
    usort($runs,static fn($a,$b)=>$b['id']<=>$a['id']);
    if (!$runs) return ['status'=>'not_found','conclusion'=>null,'run_id'=>null];
    $run=$runs[0];
    return ['status'=>$run['status']??'unknown','conclusion'=>$run['conclusion']??null,'run_id'=>$run['id'],
        'updated_at'=>is_string($run['updated_at']??null)?$run['updated_at']:null];
}

function content_publication_passed(array $run): bool {
    return ($run['status']??null)==='completed'&&($run['conclusion']??null)==='success';
}

/** Inspect the deterministic review, never accept a PR number or arbitrary target from the browser. */
function content_publication_state(array $identity,callable $request,callable $deployed): array {
    $main=seo_github_sha($request('GET','/git/ref/heads/main')['object']['sha']??null);
    $live=$deployed();
    $review=content_review_status($identity,$request);
    $result=['fresh'=>$main===$identity['base']&&$live===$identity['base'],'ready'=>false,'merged'=>false,
        'published'=>false,'retry'=>false,'retry_final'=>false,'review'=>$review,'head'=>null,'final'=>null,'publish'=>null,'production'=>null,'deploy'=>null];
    if (!content_publication_passed($review)) return $result;
    $branch='content-review/'.substr($identity['branch'],strlen('content-draft/'));
    $ref=$request('GET','/git/ref/heads/'.$branch);
    if (($ref['ref']??null)!=='refs/heads/'.$branch) throw new RuntimeException('Review branch unavailable.');
    $head=seo_github_sha($ref['object']['sha']??null);
    $candidate=$request('GET','/git/commits/'.$head);
    if (count($candidate['parents']??[])!==1||($candidate['parents'][0]['sha']??null)!==$identity['base'])
        throw new RuntimeException('Review parent changed.');
    $result['head']=$head;
    $final=content_publication_run($request('GET','/actions/workflows/full-project-validation.yml/runs?branch='.rawurlencode($branch).'&event=workflow_dispatch&per_page=20'),$head,$branch,'workflow_dispatch');
    $result['final']=$final;
    $publish=content_publication_run($request('GET','/actions/workflows/publish-content-review.yml/runs?branch=main&event=workflow_dispatch&per_page=100'),
        $identity['base'],'main','workflow_dispatch','Content publish '.$identity['branch'].' @ '.$identity['commit'].' -> '.$head);
    $result['publish']=$publish;
    $result['merged']=$main===$head;
    $result['published']=$live===$head;
    $result['deployed_commit']=$live;
    $result['ready']=$result['fresh']&&content_publication_passed($final)&&content_draft_retryable($publish);
    $result['retry_final']=$result['fresh']&&$final['status']==='completed'&&$final['conclusion']!=='success'&&content_draft_retryable($publish);
    if ($result['merged']||$result['published']) {
        $production=content_publication_run($request('GET','/actions/workflows/full-project-validation.yml/runs?branch=main&event=workflow_dispatch&per_page=100'),
            $head,'main','workflow_dispatch','Content publication '.$head);
        $result['production']=$production;
        $deployment=content_publication_run($request('GET','/actions/workflows/deploy-hostinger-premium.yml/runs?branch=main&event=workflow_run&per_page=100'),$head,'main','workflow_run');
        $result['deploy']=$deployment;
        // Recover a failed post-merge dispatch or deployment by repeating the exact MAIN validation.
        $result['retry']=$result['merged']&&!$result['published']&&$publish['status']==='completed'&&
            content_publication_passed($final)&&(content_draft_retryable($production)||
            (content_publication_passed($production)&&(
                ($deployment['status']==='completed'&&$deployment['conclusion']!=='success')||
                ($deployment['status']==='not_found'&&strtotime($production['updated_at']??'')!==false&&
                    strtotime($production['updated_at'])<time()-180)
            )));
    }
    return $result;
}

/** Every publish requires fresh server-side checks and an explicit owner POST. */
function content_publication_plan(array $identity,array $state,array $validation,mixed $head): array {
    if (!is_string($head)||!preg_match('/^[a-f0-9]{40}$/D',$head)||$head!==($state['head']??null)||
        ($state['ready']??false)!==true||!content_publication_passed($validation)||($validation['fresh']??false)!==true||
        !content_publication_passed($state['final']??[])||!is_int($state['final']['run_id']??null)||
        !is_int($validation['run_id']??null)) throw new RuntimeException('Fresh verified draft and final checks are required.');
    return ['ref'=>'main','inputs'=>['draft_branch'=>$identity['branch'],'draft_sha'=>$identity['commit'],
        'validation_run_id'=>(string)$validation['run_id'],'review_sha'=>$head,'final_run_id'=>(string)$state['final']['run_id']]];
}

function content_publication_action(array $user,array $input,bool $dispatch): never {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: private, no-store, max-age=0');
    if (!content_draft_allowed($user)) {
        audit_access_denied($user,'content');http_response_code(403);
        echo '{"error":"Only the owner may publish content."}';exit;
    }
    $lock=null;
    try {
        $private=dirname(__DIR__);$request=__NAMESPACE__.'\\content_draft_request';
        $deployed=static fn()=>seo_published_commit($private);
        if ($dispatch) {
            $path=$private.'/content-publication.lock';
            if (is_link($path)) throw new RuntimeException('Publication lock unavailable.');
            $lock=@fopen($path,'c');
            if (!$lock) throw new RuntimeException('Publication lock unavailable.');
            @chmod($path,0600);
            if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another publication request is in progress.');
        }
        $identity=content_draft_identity($input['branch']??null,$input['draft_commit']??null,$request);
        $state=content_publication_state($identity,$request,$deployed);
        if ($dispatch) {
            $head=$input['review_sha']??null;
            $key=$identity['commit'];
            if (($input['confirm']??null)!=='publish') throw new RuntimeException('Explicit publication confirmation required.');
            if ((int)($_SESSION['content_publication_requested'][$key]??0)>time()-120)
                throw new RuntimeException('Publication already requested. Refresh status.');
            if (($input['retry']??null)==='final') {
                if (!$state['retry_final']||$head!==$state['head']) throw new RuntimeException('No safe final-check retry available.');
                $validation=content_draft_validation($identity,false,$request,$deployed);
                if (!$validation['fresh']||!content_publication_passed($validation)) throw new RuntimeException('Fresh successful draft validation required.');
                $request('POST','/actions/workflows/full-project-validation.yml/dispatches',['ref'=>'content-review/'.substr($identity['branch'],strlen('content-draft/'))]);
            } elseif (($input['retry']??null)==='1') {
                if (!$state['retry']||$head!==$state['head']) throw new RuntimeException('No safe publication retry available.');
                $request('POST','/actions/workflows/full-project-validation.yml/dispatches',['ref'=>'main','inputs'=>['publication_sha'=>$head]]);
            } else {
                $validation=content_draft_validation($identity,false,$request,$deployed);
                $plan=content_publication_plan($identity,$state,$validation,$head);
                $request('POST','/actions/workflows/publish-content-review.yml/dispatches',$plan);
            }
            $_SESSION['content_publication_requested']=array_filter($_SESSION['content_publication_requested']??[],static fn($at)=>is_int($at)&&$at>time()-600);
            $_SESSION['content_publication_requested'][$key]=time();
            audit_best_effort((int)$user['id'],'content_publication_requested','content',$key,['review_sha'=>$head,'retry'=>in_array($input['retry']??null,['1','final'],true)]);
            $state['requested']=true;
            $state['ready']=false;$state['retry']=false;$state['retry_final']=false;
        }
        echo json_encode($state,JSON_THROW_ON_ERROR);
    } catch (RuntimeException|\JsonException $e) {
        http_response_code(409);echo json_encode(['error'=>$e->getMessage()],JSON_THROW_ON_ERROR);
    } finally {
        if (is_resource($lock)) {flock($lock,LOCK_UN);fclose($lock);}
    }
    exit;
}
