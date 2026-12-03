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
