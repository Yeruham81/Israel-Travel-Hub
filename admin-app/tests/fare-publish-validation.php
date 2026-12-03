<?php
declare(strict_types=1);
namespace ITH\Admin;

require_once dirname(__DIR__).'/private/src/FarePublish.php';

$fareRaw=file_get_contents(dirname(__DIR__).'/private/src/airport-fares.json');
$fareAmounts=fare_decode_registry($fareRaw);
verify(count($fareAmounts)===11&&fare_decode_registry(fare_encode_registry($fareAmounts))===$fareAmounts,'Canonical fare registry roundtrip');
verify(rejects(fn()=>fare_decode_registry(str_replace('{','{"jerusalem":550,',$fareRaw))),'Duplicate JSON keys rejected');
$oldFare=$fareAmounts['jerusalem'];$newFare=$oldFare===600?650:600;
$fareChanges=fare_publish_plan($fareAmounts,['jerusalem'=>(string)$newFare],['jerusalem'=>(string)$oldFare]);
verify($fareChanges===['jerusalem'=>['old'=>$oldFare,'new'=>$newFare]],'Exact requested fare change');
verify(rejects(fn()=>fare_publish_plan($fareAmounts,['jerusalem'=>'-1'],['jerusalem'=>(string)$oldFare])),'Negative fare rejected');
verify(rejects(fn()=>fare_publish_plan($fareAmounts,['unknown'=>'600'],['unknown'=>'550'])),'Unknown fare rejected');
verify(rejects(fn()=>fare_publish_plan($fareAmounts,['jerusalem'=>(string)$newFare],['jerusalem'=>(string)($oldFare+1)])),'Stale baseline rejected');
verify(rejects(fn()=>fare_publish_plan($fareAmounts,['jerusalem'=>(string)$oldFare],['jerusalem'=>(string)$oldFare])),'Unchanged fare rejected');
verify(fare_publish_allowed(['role'=>'owner'])&&fare_publish_allowed(['role'=>'admin'])&&!fare_publish_allowed(['role'=>'editor'])&&!fare_publish_allowed(['role'=>'viewer']),'Only owner and administrator can publish');
$fareHead=str_repeat('a',40);$fareTree=str_repeat('b',40);$newFareTree=str_repeat('c',40);$newFareCommit=str_repeat('d',40);
$fareCalls=[];
$fareRequest=static function(string $method,string $endpoint,?array $body=null) use (&$fareCalls,$fareHead,$fareTree,$newFareTree,$newFareCommit,$fareRaw): array {
    $fareCalls[]=[$method,$endpoint,$body];
    return match($method.' '.$endpoint) {
        'GET /git/ref/heads/main'=>['object'=>['sha'=>$fareHead]],
        'GET /git/commits/'.$fareHead=>['tree'=>['sha'=>$fareTree]],
        'GET /contents/'.FARE_REGISTRY_PATH.'?ref='.$fareHead=>['encoding'=>'base64','content'=>base64_encode($fareRaw)],
        'POST /git/trees'=>['sha'=>$newFareTree],
        'POST /git/commits'=>['sha'=>$newFareCommit],
        'PATCH /git/refs/heads/main'=>['object'=>['sha'=>$newFareCommit]],
        default=>throw new \RuntimeException('Unexpected fare GitHub request'),
    };
};
verify(fare_commit_changes($fareHead,$fareAmounts,$fareChanges,$fareRequest)===$newFareCommit,'Fare commit returned after ref confirmation');
$fareTreeBody=$fareCalls[3][2];
verify($fareTreeBody['base_tree']===$fareTree&&count($fareTreeBody['tree'])===1&&$fareTreeBody['tree'][0]['path']===FARE_REGISTRY_PATH,'Only canonical fare JSON may change');
$afterFare=fare_decode_registry($fareTreeBody['tree'][0]['content']);
verify($afterFare['jerusalem']===$newFare,'New fare committed');
$afterFare['jerusalem']=$oldFare;
verify($afterFare===$fareAmounts&&$fareCalls[5][2]===['sha'=>$newFareCommit,'force'=>false],'Other amounts preserved and ref never forced');
$fareCalls=[];
verify(rejects(fn()=>fare_commit_changes(str_repeat('e',40),$fareAmounts,$fareChanges,$fareRequest))&&count($fareCalls)===1,'Concurrent MAIN changes stop before writes');
$fareDir=sys_get_temp_dir().'/ith-fare-test-'.bin2hex(random_bytes(8));
mkdir($fareDir,0700);
try {
    file_put_contents($fareDir.'/seo-published-commit',$fareHead."\n");
    $fareSnapshot=['commit'=>$fareHead,'amounts'=>$fareAmounts,'verified_at'=>'2026-12-03T00:00:00Z'];
    file_put_contents($fareDir.'/fare-published-snapshot.json',json_encode($fareSnapshot));
    verify(fare_deployed_snapshot($fareDir)===$fareSnapshot,'Verified deployed fare snapshot recognized');
    file_put_contents($fareDir.'/seo-published-commit',$newFareCommit."\n");
    verify(fare_deployed_snapshot($fareDir)===null,'Snapshot from another deployment not treated as live');
    unlink($fareDir.'/seo-published-commit');
    verify(fare_deployed_snapshot($fareDir)===null,'In-progress deployment not treated as verified');
} finally {
    @unlink($fareDir.'/seo-published-commit');@unlink($fareDir.'/fare-published-snapshot.json');rmdir($fareDir);
}
fwrite(STDOUT,"PASS: canonical fare publication plan, restricted GitHub writes, concurrency and verified deployed snapshot\n");


require_once dirname(__DIR__).'/private/src/FareViews.php';
$fareForm=['published_commit'=>$fareHead,'save_route'=>'jerusalem',
    'amounts'=>['jerusalem'=>(string)$newFare,'tel-aviv'=>(string)$fareAmounts['tel-aviv']],
    'baselines'=>['jerusalem'=>(string)$oldFare,'tel-aviv'=>(string)$fareAmounts['tel-aviv']]];
$selectedFare=fare_form_input($fareForm);
verify($selectedFare['amounts']===['jerusalem'=>(string)$newFare]&&$selectedFare['published_commit']===$fareHead,'Row save selects only named destination');
$fareForm['save_route']='all';
verify(fare_form_input($fareForm)['amounts']===$fareForm['amounts'],'Batch save retains submitted destinations');
verify(rejects(fn()=>fare_form_input(array_replace($fareForm,['save_route'=>'unknown']))),'Unknown row save rejected');
verify(rejects(fn()=>fare_form_input(array_replace($fareForm,['amounts'=>['unknown'=>'600']]))),'Unknown submitted fare rejected');
verify(fare_page_links('dead-sea')===['All transfers'=>'/airport-transfers/','Transfer'=>'/airport-transfers/ein-bokek/','Guide'=>'/travel-blog/ben-gurion-airport-to-ein-bokek/'],'Ein Bokek links use correct slug');
verify(count(fare_page_links('raanana'))===1,'Hub-only destinations have only valid links');
$fareViewSnapshot=['commit'=>$fareHead,'amounts'=>$fareAmounts,'verified_at'=>'2026-12-03T10:00:00Z','public_status'=>'verified','public_verified_at'=>'2026-12-03T10:00:00Z'];
$fareViewLast=['jerusalem'=>['amount'=>$oldFare,'commit'=>$fareHead,'at'=>'2026-12-03 09:00:00','by'=>'Example <editor>']];
ob_start();render_fare_table(['role'=>'owner'],$fareViewSnapshot,$fareViewLast,true);$fareOwnerHtml=ob_get_clean();
verify(substr_count($fareOwnerHtml,'data-fare-input')===11&&substr_count($fareOwnerHtml,'data-fare-row-save')===11,'Owner edits all eleven fare rows');
verify(str_contains($fareOwnerHtml,'Save all changes')&&str_contains($fareOwnerHtml,'publish_fares')&&str_contains($fareOwnerHtml,'name="csrf"'),'Direct batch form includes CSRF');
verify(str_contains($fareOwnerHtml,'Last updated')&&str_contains($fareOwnerHtml,'Updated by')&&str_contains($fareOwnerHtml,'Example &lt;editor&gt;'),'Last update fields and escaped actor');
verify(!str_contains($fareOwnerHtml,'Save draft')&&!str_contains($fareOwnerHtml,'Approve')&&!str_contains($fareOwnerHtml,'Export approved'),'Legacy review actions hidden');
foreach([['editor',$fareViewSnapshot,true],['admin',null,true],['admin',$fareViewSnapshot,false]] as [$role,$snapshot,$configured]) {
    ob_start();render_fare_table(['role'=>$role],$snapshot,[],$configured);$readOnlyFareHtml=ob_get_clean();
    verify(!str_contains($readOnlyFareHtml,'data-fare-input')&&!str_contains($readOnlyFareHtml,'publish_fares'),'Read-only or unconfigured fare table has no editable fields');
}
ob_start();render_fare_table(['role'=>'owner'],null,[],true);$unverifiedFareHtml=ob_get_clean();
verify(str_contains($unverifiedFareHtml,'Reference fare')&&str_contains($unverifiedFareHtml,'Unverified'),'Missing verified snapshot not described as published');
$fareViewLast['jerusalem']['amount']=$newFare;
$fareViewLast['jerusalem']['at']='2026-12-03 10:01:00';
ob_start();render_fare_table(['role'=>'owner'],$fareViewSnapshot,$fareViewLast,true);$pendingFareHtml=ob_get_clean();
verify(str_contains($pendingFareHtml,'Not yet verified')&&str_contains($pendingFareHtml,'₪'.number_format($newFare))&&str_contains($pendingFareHtml,'Saved fare')&&!str_contains($pendingFareHtml,'data-fare-input')&&str_contains($pendingFareHtml,'data-fare-poll='),'Saved but unverified amount distinguished from published value');
fwrite(STDOUT,"PASS: fare form selection, batch save, page links, read-only roles, verification status and last update display\n");


$fareNow=strtotime('2026-12-03T10:10:00Z');
$fareSaved=$fareViewLast['jerusalem'];$fareSaved['commit']=$newFareCommit;
$fareRun=['head_sha'=>$newFareCommit,'file'=>'full-project-validation.yml','branch'=>'main','event'=>'push','status'=>'failure','id'=>123,'attempt'=>1,'url'=>'https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/123'];
$fareGithub=['connected'=>true,'stale'=>false,'runs'=>[$fareRun]];
verify(fare_publication_state($fareViewSnapshot,'jerusalem',$fareSaved,$fareGithub,$fareNow)['state']==='failed','Exact MAIN validation failure recognized');
$unrelated=$fareGithub;$unrelated['runs'][0]['head_sha']=$fareHead;
verify(fare_publication_state($fareViewSnapshot,'jerusalem',$fareSaved,$unrelated,$fareNow)['state']==='pending','Unrelated workflow failure not attributed to fare');
$staleGithub=$fareGithub;$staleGithub['stale']=true;
verify(fare_publication_state(null,'jerusalem',$fareSaved,$staleGithub,$fareNow)['state']==='pending','Stale workflow evidence does not establish failure');
$rerun=$fareRun;$rerun['attempt']=2;$rerun['status']='in_progress';
$fareGithub['runs'][]=$rerun;
verify(fare_publication_state($fareViewSnapshot,'jerusalem',$fareSaved,$fareGithub,$fareNow)['label']==='Validating','New validation attempt replaces earlier failed attempt');
verify(fare_publication_state(null,'jerusalem',$fareSaved,[],$fareNow+3600)['state']==='overdue','Missing verification after grace is overdue, not failed');
$publishedFare=$fareViewSnapshot;$publishedFare['verified_at']='2026-12-03T10:12:00Z';$publishedFare['public_verified_at']=$publishedFare['verified_at'];$publishedFare['commit']=$newFareCommit;
$publishedFare['amounts']['jerusalem']=$newFare;
verify(fare_publication_state($publishedFare,'jerusalem',$fareSaved,$fareGithub,$fareNow+120)['state']==='published','Verified origin amount supersedes earlier failed validation');
$publishedFare['amounts']['jerusalem']=$oldFare;
verify(fare_publication_state($publishedFare,'jerusalem',$fareSaved,[],$fareNow+120)['state']==='different','Different later verified amount is not described as ongoing publication');
$fareSummary=fare_publication_summary($fareViewSnapshot,['jerusalem'=>$fareSaved],[],$fareNow+3600);
verify($fareSummary['status']==='warning'&&$fareSummary['counts']['overdue']===1&&$fareSummary['counts']['published']===10,'Aggregate status reports overdue without changing fare data');
verify(fare_publication_summary(null,[],[],$fareNow)['status']==='unknown','No verified deployment is unknown');
verify(isset(technical_catalog()['fare_publication_request'])&&in_array('fare_publication_request',notification_critical_codes(),true),'Unconfirmed request enters sanitized critical incident catalog');
fwrite(STDOUT,"PASS: fare publication monitoring, exact validation evidence, overdue warning and verified origin reconciliation\n");

$originOnly=$fareViewSnapshot;unset($originOnly['public_status'],$originOnly['public_verified_at']);
verify(fare_publication_state($originOnly,'jerusalem',null,[],$fareNow)['state']==='unknown','Origin-only snapshot cannot establish public publication');
$publicFailure=$publishedFare;$publicFailure['amounts']['jerusalem']=$newFare;$publicFailure['public_status']='failed';unset($publicFailure['public_verified_at']);
verify(fare_publication_state($publicFailure,'jerusalem',$fareSaved,[],$fareNow+120)['label']==='Public verification failed','Public mismatch prevents Published despite verified origin');
verify(fare_publication_state(null,'jerusalem',$fareSaved,['fare_deploy'=>['commit'=>$newFareCommit,'id'=>123,'attempt'=>1]],$fareNow)['label']==='Deploying','Exact upload marker identifies deployment');
verify(fare_publication_state(null,'jerusalem',$fareSaved,['fare_deploy'=>['commit'=>$fareHead,'id'=>123,'attempt'=>1]],$fareNow)['label']!=='Deploying','Unrelated upload marker ignored');
verify(str_contains($fareOwnerHtml,'fare-status-published')&&str_contains($fareOwnerHtml,'Verified at')&&str_contains($fareOwnerHtml,'data-fare-poll="0"'),'Verified public status is green and stops polling');

$deployFailed=$fareRun;$deployFailed['file']='deploy-hostinger-premium.yml';
$deployEvidence=['fare_deploy'=>['commit'=>$newFareCommit,'id'=>123,'attempt'=>1],'connected'=>true,'stale'=>false,'runs'=>[$deployFailed]];
verify(fare_publication_state(null,'jerusalem',$fareSaved,$deployEvidence,$fareNow)['label']==='Deployment failed or stopped','Exact deployment failure identified');
$deployEvidence['runs'][0]['attempt']=2;
verify(fare_publication_state(null,'jerusalem',$fareSaved,$deployEvidence,$fareNow)['label']==='Deploying','Unmatched deployment attempt does not establish failure');
