<?php
declare(strict_types=1);
require_once __DIR__.'/../private/src/Core.php';
require_once __DIR__.'/../private/src/ContentViews.php';
use function ITH\Admin\{content_snapshot_rows,content_filters,content_matching_rows,content_write_csv,content_age_band,content_date_age,content_age_label,content_status_rank,content_review_indicator,content_review_counts,role_allows,seo_categories};

function check(bool $condition,string $message): void {
    if (!$condition) throw new RuntimeException($message);
}
$pages=json_decode(file_get_contents(__DIR__.'/../../src/data/content-dates.json'),true,32,JSON_THROW_ON_ERROR);
$sha=str_repeat('a',40);$snapshot=['version'=>1,'commit'=>$sha,'pages'=>$pages];
$paths=array_keys($pages);$today=(new DateTimeImmutable('now',new DateTimeZone('Asia/Jerusalem')))->format('Y-m-d');
$rows=content_snapshot_rows($snapshot,$sha,$paths,$today);
check(count($rows)===count($pages),'All canonical records loaded');
$filters=content_filters([],seo_categories($paths));
$sorted=content_matching_rows($rows,$filters);
check(count($sorted)===count($rows),'Default filter includes all rows');
$unknown=content_matching_rows($rows,content_filters(['review'=>'unknown'],seo_categories($paths)));
check(count($unknown)===count(array_filter($pages,static fn($p)=>$p['lastReviewedAt']===null)),'Unknown reviews remain unknown');
foreach ($unknown as $row) check($row['reviewed']===null,'Unknown review filter');
$filtered=content_matching_rows($rows,content_filters(['q'=>'masada','category'=>'attractions'],seo_categories($paths)));
check(count($filtered)===1&&$filtered[0]['path']==='/attractions/masada/','Search and category filter');
$stream=fopen('php://temp','w+');content_write_csv($stream,$filtered);rewind($stream);$csv=stream_get_contents($stream);fclose($stream);
check(str_contains($csv,'Last reviewed')&&str_contains($csv,$pages['/attractions/masada/']['publishedAt']),'CSV includes canonical dates');
foreach ([
    array_replace($snapshot,['commit'=>str_repeat('b',40)]),
    array_replace($snapshot,['pages'=>array_diff_key($pages,['/'=>true])]),
    array_replace($snapshot,['pages'=>array_replace($pages,['/'=>array_replace($pages['/'],['lastReviewedAt'=>'2026-02-30'])])]),
] as $bad) {
    $rejected=false;
    try { content_snapshot_rows($bad,$sha,$paths,$today); } catch (RuntimeException $e) { $rejected=true; }
    check($rejected,'Invalid or unsynchronized snapshot rejected');
}
// Deterministic calendar-day thresholds, independent review and update ages, and scoped counts.
$asOf='2027-06-01';
$clock=new DateTimeImmutable($asOf,new DateTimeZone('UTC'));
$ago=static fn(int $n): string=>$clock->modify('-'.$n.' days')->format('Y-m-d');
foreach ([0=>'recent',1=>'recent',90=>'recent',91=>'approaching',180=>'approaching',181=>'overdue'] as $days=>$band) {
    check(content_date_age($ago($days),$asOf)===$days&&content_age_band($days)===$band,'Calendar age boundary '.$days);
}
check(content_date_age('2027-03-27','2027-03-29')===2,'DST calendar days');
check(content_date_age(null,$asOf)===null&&content_age_band(null)==='unknown','Missing review remains unknown');
check(array_map('ITH\\Admin\\content_status_rank',[null,181,180,90])===[0,1,2,3],'Status priority order matches four review bands');
check(content_age_label(0)==='Today'&&content_age_label(1)==='1 day ago'&&content_age_label(91)==='91 days ago','Readable date ages');
foreach ([0=>['recent','Recently reviewed · Today'],1=>['recent','Recently reviewed · 1 day ago'],90=>['recent','Recently reviewed · 90 days ago'],91=>['approaching','Review approaching · 91 days ago'],180=>['approaching','Review approaching · 180 days ago'],181=>['overdue','Review overdue · 181 days ago']] as $days=>[$band,$label]) {
    check(content_review_indicator($days)===['band'=>$band,'label'=>$label],'Review indicator at '.$days.' days');
}
check(content_review_indicator(null)===['band'=>'unknown','label'=>'No recorded review'],'Unknown review indicator');
$fixture=[];
foreach (['/attractions/a/'=>[200,0],'/attractions/b/'=>[10,91],'/attractions/c/'=>[20,181],'/attractions/d/'=>[0,null],'/attractions/e/'=>[90,90],'/accommodation/f/'=>[180,180]] as $path=>[$updated,$reviewed]) {
    $fixture[$path]=['publishedAt'=>'2025-01-01','updatedAt'=>$ago($updated),'lastReviewedAt'=>$reviewed===null?null:$ago($reviewed)];
}
$fixtureRows=content_snapshot_rows(['version'=>1,'commit'=>$sha,'pages'=>$fixture],$sha,array_keys($fixture),$asOf);
$indicatorBands=[];
foreach ($fixtureRows as $row) $indicatorBands[$row['path']]=content_review_indicator($row['reviewed_age'])['band'];
check($indicatorBands['/attractions/a/']==='recent'&&$indicatorBands['/attractions/c/']==='overdue'&&$indicatorBands['/attractions/d/']==='unknown','Review indicator is independent of update age');
$fixtureCategories=seo_categories(array_keys($fixture));
$filter=static fn(array $q)=>content_filters($q,$fixtureCategories);
$match=static fn(array $q)=>array_column(content_matching_rows($fixtureRows,$filter($q)),'path');
check($match([])===['/attractions/d/','/attractions/c/','/accommodation/f/','/attractions/b/','/attractions/e/','/attractions/a/'],'Default order prioritizes missing and oldest reviews');
check($match(['sort'=>'status','dir'=>'asc'])===['/attractions/d/','/attractions/c/','/accommodation/f/','/attractions/b/','/attractions/e/','/attractions/a/'],'Status ascending prioritizes unknown, overdue, approaching, recent');
check($match(['sort'=>'status','dir'=>'desc'])===['/attractions/a/','/attractions/e/','/attractions/b/','/accommodation/f/','/attractions/c/','/attractions/d/'],'Status descending reverses review priority');
check($match(['sort'=>'status','dir'=>'asc','date_type'=>'updated','age'=>'recent'])===['/attractions/d/','/attractions/c/','/attractions/b/','/attractions/e/'],'Status sorting remains review-based under update filtering');
check($match(['age'=>'recent'])===['/attractions/e/','/attractions/a/'],'Recent review filter');
check($match(['age'=>'approaching'])===['/accommodation/f/','/attractions/b/'],'Approaching boundaries');
check($match(['age'=>'overdue'])===['/attractions/c/'],'Overdue review filter');
check($match(['date_type'=>'updated','age'=>'overdue'])===['/attractions/a/'],'Old update does not imply old review');
check($match(['review'=>'unknown'])===['/attractions/d/'],'Legacy review filter');
check($match(['date_type'=>'updated','age'=>'recent','category'=>'attractions','q'=>'/b/'])===['/attractions/b/'],'Age combines with search and category');
check($filter(['date_type'=>'updated','age'=>'unknown'])['age']==='','Unknown is not applicable to update dates');
check($filter(['date_type'=>['bad'],'age'=>['bad']])['age']==='','Malformed filter rejected');
check(content_review_counts($fixtureRows,$filter(['category'=>'attractions','date_type'=>'updated','age'=>'recent']))===['recent'=>2,'approaching'=>1,'overdue'=>1,'unknown'=>1],'Review cards respect search/category but not age selection');
check(role_allows('owner','content')&&role_allows('admin','content')&&!role_allows('viewer','content')&&!role_allows('editor','content'),'Content permissions');
// Read-only source selection: canonical page, deployment commit and per-page file scope.
$sourcePaths=['/','/attractions/masada/'];
$home='src/routes/index.tsx';$masada='src/routes/attractions.masada.tsx';$shared='src/components/Guide.tsx';
$source=['version'=>1,'commit'=>$sha,'pages'=>[
    '/'=>['route'=>$home,'files'=>[$home,$shared,'src/data/generated/guide-directory.ts']],
    '/attractions/masada/'=>['route'=>$masada,'files'=>[$masada,$shared]],
],'files'=>[$home=>['kind'=>'route','count'=>1],$masada=>['kind'=>'route','count'=>1],$shared=>['kind'=>'component','count'=>2]]];
$select=static fn($page,$file=null,$snapshot=null)=>\ITH\Admin\content_source_selection($snapshot??$source,$sha,$sourcePaths,$page,$file);
check($select('/')['file']===$home,'Default source route');
check($select('/',$shared)['options'][$shared]['count']===2,'Shared source warning count');
check(!isset($select('/')['options']['src/data/generated/guide-directory.ts']),'Generated source excluded');
foreach ([['/',$masada],['/','../../config.php'],['/',['bad']],['/api/quote-request/',null],['/unknown/',null],['/',null,array_replace($source,['commit'=>str_repeat('b',40)])]] as $args) {
    $rejected=false;try {$select(...$args);}catch(RuntimeException $e){$rejected=true;}
    check($rejected,'Invalid source selection rejected');
}
check(\ITH\Admin\content_source_url($sha,$home)==='https://raw.githubusercontent.com/Yeruham81/Israel-Travel-Hub/'.$sha.'/'.$home,'Immutable source URL');
foreach (['src/routes/api.quote-request.ts','src/routes/__root.tsx','src/data/../config.ts','admin-app/private/config.php','src/data/example.server.ts'] as $bad) check(!\ITH\Admin\content_source_path($bad),'Unsafe source path rejected');
$root=sys_get_temp_dir().'/ith-content-source-'.bin2hex(random_bytes(8));mkdir($root);
try {
    $html='<html><script>alert(1)</script><textarea></textarea></html>';
    file_put_contents($root.'/index.html',$html);
    check(\ITH\Admin\content_source_html($root,$sourcePaths,'/')===$html,'Published HTML read as text');
    check(!str_contains(\ITH\Admin\escape($html),'<script>'),'Source code escaped');
    $rejected=false;try {\ITH\Admin\content_source_html($root,$sourcePaths,'/../');}catch(RuntimeException $e){$rejected=true;}
    check($rejected,'Unsafe HTML path rejected');
} finally {unlink($root.'/index.html');rmdir($root);}
$textIndex=['version'=>1,'commit'=>$sha,'pages'=>[
    '/'=>[['Adult ₪37','p','main'],['Hours 08:00','p','main']],
    '/attractions/masada/'=>[['Adult ₪37','td','main'],['Child ₪21','td','main'],['₪37 and ₪37','p','shared']],
]];
$valid=\ITH\Admin\content_text_validate($textIndex,$sha,$sourcePaths);
$result=\ITH\Admin\content_text_matches($valid,'/','0','₪37');
check(count($result['matches'])===3&&$result['occurrences']===4,'All indexed matching occurrences counted');
check($result['matches'][1]['after']==='Child ₪21','Match context preserved');
foreach ([['/','0','missing'],['/','999','₪37'],['/unknown/','0','₪37']] as $args) {
    $rejected=false;try {\ITH\Admin\content_text_matches($valid,...$args);}catch(RuntimeException $e){$rejected=true;}
    check($rejected,'Invalid match input rejected');
}
$rejected=false;try {\ITH\Admin\content_text_validate($valid,str_repeat('b',40),$sourcePaths);}catch(RuntimeException $e){$rejected=true;}
check($rejected,'Stale text inventory rejected');
$groups=[['id'=>0,'original'=>'₪37','replacement'=>'₪40','scope'=>'current','pages'=>['/']]];
$plan=\ITH\Admin\content_draft_plan($valid,'/',$groups);
check($plan['changes']===[['page'=>'/','id'=>0,'original'=>'₪37','replacement'=>'₪40']],'Current draft isolates selected occurrence');
check(\ITH\Admin\content_draft_allowed(['role'=>'owner'])&&!\ITH\Admin\content_draft_allowed(['role'=>'admin']),'Owner only draft permission');
foreach ([
    [array_replace($groups[0],['pages'=>['/','/unknown/']])],
    [array_replace($groups[0],['scope'=>'all'])],
    [array_replace($groups[0],['scope'=>'all','pages'=>$sourcePaths])],
    [$groups[0],$groups[0]],
] as $bad) {
    $rejected=false;try {\ITH\Admin\content_draft_plan($valid,'/',$bad);}catch(RuntimeException $e){$rejected=true;}
    check($rejected,'Invalid, incomplete, ambiguous or overlapping draft rejected');
}
$calls=[];$newCommit=str_repeat('c',40);$newTree=str_repeat('d',40);$id=str_repeat('e',32);
$request=static function(string $method,string $endpoint,?array $body=null) use (&$calls,$sha,$newTree,$newCommit,$id):array {
    $calls[]=[$method,$endpoint,$body];
    return match($method.' '.$endpoint) {
        'GET /git/ref/heads/main'=>['object'=>['sha'=>$sha]],
        'GET /git/commits/'.$sha=>['tree'=>['sha'=>str_repeat('b',40)]],
        'POST /git/trees'=>['sha'=>$newTree],
        'POST /git/commits'=>['sha'=>$newCommit],
        'POST /git/refs'=>['ref'=>'refs/heads/content-draft/'.$id,'object'=>['sha'=>$newCommit]],
        default=>throw new RuntimeException('Unexpected API request'),
    };
};
$saved=\ITH\Admin\content_draft_commit($plan,$id,$request,static fn()=>$sha);
check($saved['commit']===$newCommit&&$saved['branch']==='content-draft/'.$id,'Draft branch creation confirmed');
check(count($calls)===6&&$calls[2][2]['tree'][0]['path']==='content-drafts/request.json','Only fixed draft JSON written');
check(json_decode($calls[2][2]['tree'][0]['content'],true)===$plan,'Exact validated draft stored');
check($calls[5][2]['ref']==='refs/heads/content-draft/'.$id,'No MAIN ref update');
$calls=[];$rejected=false;
try {\ITH\Admin\content_draft_commit($plan,$id,$request,static fn()=>str_repeat('f',40));}catch(RuntimeException $e){$rejected=true;}
check($rejected&&count($calls)===1,'Stale deployment rejects before any write');
$identity=['branch'=>'content-draft/'.$id,'commit'=>$newCommit,'base'=>$sha];
$title='Content draft '.$identity['branch'].' @ '.$newCommit;
$run=['id'=>123,'display_title'=>$title,'head_sha'=>$sha,'head_branch'=>'main','event'=>'workflow_dispatch','status'=>'completed','conclusion'=>'success'];
check(\ITH\Admin\content_draft_run_status($identity,['workflow_runs'=>[$run]])['conclusion']==='success','Exact draft run identified');
foreach (['head_sha'=>str_repeat('f',40),'display_title'=>'wrong','event'=>'push','head_branch'=>'other'] as $key=>$value) {
    check(\ITH\Admin\content_draft_run_status($identity,['workflow_runs'=>[array_replace($run,[$key=>$value])]])['status']==='not_found','Unrelated run ignored');
}
$calls=[];
$validationRequest=static function(string $method,string $endpoint,?array $body=null) use (&$calls,$sha):array {
    $calls[]=[$method,$endpoint,$body];
    return match($method.' '.$endpoint) {
        'GET /git/ref/heads/main'=>['object'=>['sha'=>$sha]],
        'GET /actions/workflows/validate-content-draft.yml/runs?branch=main&event=workflow_dispatch&per_page=100'=>['workflow_runs'=>[]],
        'POST /actions/workflows/validate-content-draft.yml/dispatches'=>[],
        default=>throw new RuntimeException('Unexpected validation request'),
    };
};
$status=\ITH\Admin\content_draft_validation($identity,true,$validationRequest,static fn()=>$sha);
check($status['status']==='requested'&&$calls[2][2]===['ref'=>'main','inputs'=>['draft_branch'=>$identity['branch'],'draft_sha'=>$newCommit]],'Dispatch pinned to MAIN and exact draft SHA');
$calls=[];$rejected=false;
try {\ITH\Admin\content_draft_validation($identity,true,$validationRequest,static fn()=>str_repeat('f',40));}catch(RuntimeException $e){$rejected=true;}
check($rejected&&count($calls)===2,'Stale draft cannot dispatch');
$approved=['fresh'=>true,'status'=>'completed','conclusion'=>'success','run_id'=>123];
$review=\ITH\Admin\content_review_plan($identity,$approved,'123');
check($review===['ref'=>'main','inputs'=>['draft_branch'=>$identity['branch'],'draft_sha'=>$newCommit,'validation_run_id'=>'123']],'Review pinned to verified draft and run');
foreach ([
    [array_replace($approved,['fresh'=>false]),'123'],
    [array_replace($approved,['conclusion'=>'failure']),'123'],
    [array_replace($approved,['status'=>'in_progress']),'123'],
    [$approved,'124'],
    [$approved,'123;echo bad'],
] as [$bad,$runId]) {
    $rejected=false;try {\ITH\Admin\content_review_plan($identity,$bad,$runId);}catch(RuntimeException $e){$rejected=true;}
    check($rejected,'Unverified or stale review rejected');
}
$reviewRun=array_replace($run,['display_title'=>'Content review '.$identity['branch'].' @ '.$newCommit]);
check(\ITH\Admin\content_draft_run_status($identity,['workflow_runs'=>[$run,$reviewRun]],'Content review ')['run_id']===123,'Review lookup uses distinct title');
check(\ITH\Admin\content_draft_run_status($identity,['workflow_runs'=>[$run]],'Content review ')['status']==='not_found','Validation run cannot count as review');
echo "Content date, source, text, draft, validation and review checks passed\n";

$receipt=['draftCommit'=>$newCommit,'recordedAt'=>'2026-12-13T10:00:00.000Z','changes'=>[
    ['page'=>'/','before'=>'Adult ₪37','after'=>'Adult ₪40','tag'=>'p','region'=>'main'],
]];
$history=['version'=>1,'commit'=>$sha,'records'=>[$receipt]];
$current=[['Adult ₪40','p','main'],['Unrelated later edit','p','main']];
$rows=\ITH\Admin\content_history_rows($history,$sha,'/',$current);
check(count($rows)===1&&$rows[0]['restoreId']===0,'History identifies exact current text');
check(\ITH\Admin\content_history_restore_id([['Adult ₪41','p','main']],$receipt['changes'][0])===null,'Changed text cannot be automatically restored');
check(\ITH\Admin\content_history_restore_id([$current[0],$current[0]],$receipt['changes'][0])===null,'Ambiguous history restore rejected');
$rejected=false;try {\ITH\Admin\content_history_rows($history,str_repeat('f',40),'/',$current);}catch(RuntimeException $e){$rejected=true;}
check($rejected,'Stale history rejected');

$finalRun=['id'=>124,'head_sha'=>$newTree,'head_branch'=>'content-review/'.$id,'event'=>'workflow_dispatch','status'=>'completed','conclusion'=>'success'];
$final=\ITH\Admin\content_publication_run(['workflow_runs'=>[$finalRun]],$newTree,'content-review/'.$id,'workflow_dispatch');
check(\ITH\Admin\content_publication_passed($final),'Final validation pinned to candidate');
foreach (['head_sha'=>$sha,'event'=>'pull_request','head_branch'=>'main'] as $field=>$value) {
    check(\ITH\Admin\content_publication_run(['workflow_runs'=>[array_replace($finalRun,[$field=>$value])]],$newTree,'content-review/'.$id,'workflow_dispatch')['status']==='not_found','Unrelated publication check rejected');
}
$publication=['head'=>$newTree,'ready'=>true,'final'=>$final];
$publishPlan=\ITH\Admin\content_publication_plan($identity,$publication,$approved,$newTree);
check($publishPlan['inputs']===['draft_branch'=>$identity['branch'],'draft_sha'=>$newCommit,'validation_run_id'=>'123','review_sha'=>$newTree,'final_run_id'=>'124'],'Publication pinned to both verified runs');
foreach ([
    [array_replace($publication,['ready'=>false]),$approved,$newTree],
    [$publication,array_replace($approved,['fresh'=>false]),$newTree],
    [$publication,$approved,$sha],
    [array_replace($publication,['final'=>array_replace($final,['conclusion'=>'failure'])]),$approved,$newTree],
] as [$badState,$badValidation,$badHead]) {
    $rejected=false;try {\ITH\Admin\content_publication_plan($identity,$badState,$badValidation,$badHead);}catch(RuntimeException $e){$rejected=true;}
    check($rejected,'Stale or unverified publication rejected');
}
echo "Publication plan checks passed\n";

$mainNow=$sha;$liveNow=$sha;$finalConclusion='success';$publishedRun=[];
$mockPublication=static function(string $method,string $endpoint,?array $body=null) use (&$mainNow,&$finalConclusion,&$publishedRun,$identity,$id,$newTree,$reviewRun,$finalRun,$sha):array {
    if ($method!=='GET') throw new RuntimeException('Status must never write');
    return match($endpoint) {
        '/git/ref/heads/main'=>['object'=>['sha'=>$mainNow]],
        '/actions/workflows/prepare-content-review.yml/runs?branch=main&event=workflow_dispatch&per_page=100'=>['workflow_runs'=>[$reviewRun]],
        '/git/ref/heads/content-review/'.$id=>['ref'=>'refs/heads/content-review/'.$id,'object'=>['sha'=>$newTree]],
        '/git/commits/'.$newTree=>['parents'=>[['sha'=>$sha]]],
        '/actions/workflows/full-project-validation.yml/runs?branch=content-review%2F'.$id.'&event=workflow_dispatch&per_page=20'=>['workflow_runs'=>[array_replace($finalRun,['conclusion'=>$finalConclusion])]],
        '/actions/workflows/publish-content-review.yml/runs?branch=main&event=workflow_dispatch&per_page=100'=>['workflow_runs'=>$publishedRun],
        '/actions/workflows/full-project-validation.yml/runs?branch=main&event=workflow_dispatch&per_page=100'=>['workflow_runs'=>[]],
        '/actions/workflows/deploy-hostinger-premium.yml/runs?branch=main&event=workflow_run&per_page=100'=>['workflow_runs'=>[]],
        default=>throw new RuntimeException('Unexpected status endpoint '.$endpoint),
    };
};
$deployedNow=static function() use (&$liveNow):string {return $liveNow;};
$state=\ITH\Admin\content_publication_state($identity,$mockPublication,$deployedNow);
check($state['ready']&&!$state['published'],'Exact fresh review is ready, not published');
$finalConclusion='failure';
$state=\ITH\Admin\content_publication_state($identity,$mockPublication,$deployedNow);
check(!$state['ready']&&$state['retry_final'],'Failed final validation blocks publishing and permits retry');
$finalConclusion='success';$mainNow=str_repeat('f',40);
$state=\ITH\Admin\content_publication_state($identity,$mockPublication,$deployedNow);
check(!$state['ready']&&!$state['fresh'],'Changed MAIN blocks stale publication');
$mainNow=$newTree;
$state=\ITH\Admin\content_publication_state($identity,$mockPublication,$deployedNow);
check($state['merged']&&!$state['published'],'Merge is not equivalent to publication');
$liveNow=$newTree;
$state=\ITH\Admin\content_publication_state($identity,$mockPublication,$deployedNow);
check($state['published']&&!$state['ready'],'Exact deployed revision confirms publication');
echo "Publication state checks passed\n";

check(\ITH\Admin\content_history_has_draft($history,$sha,$newCommit),'Verified deployed history confirms exact published draft');
check(!\ITH\Admin\content_history_has_draft($history,str_repeat('f',40),$newCommit),'Stale history is not publication evidence');
check(!\ITH\Admin\content_history_has_draft($history,$sha,$newTree),'Unrelated draft cannot count as published');
$laterHistory=array_replace($history,['commit'=>str_repeat('f',40)]);
check(\ITH\Admin\content_history_has_draft($laterHistory,str_repeat('f',40),$newCommit),'Later verified deployment retains publication receipt');
