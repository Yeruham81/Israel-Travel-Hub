<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/GithubMonitor.php';

$ghNow=strtotime('2026-12-03T16:00:00Z');
$run=static function(int $id,string $file,string $branch='main',string $status='completed',string $conclusion='success',string $event='push'): array {
    return ['id'=>$id,'run_attempt'=>1,'name'=>$file,'path'=>'.github/workflows/'.$file.'@refs/heads/'.$branch,'head_branch'=>$branch,'status'=>$status,'conclusion'=>$conclusion,'event'=>$event,'created_at'=>'2026-12-03T15:00:00Z','run_started_at'=>'2026-12-03T15:01:00Z','updated_at'=>'2026-12-03T15:03:00Z','html_url'=>'https://untrusted.invalid/','token'=>'not stored'];
};
$public=$run(20,'deploy-hostinger-premium.yml','main','completed','success','workflow_dispatch');
$verified=$run(19,'deploy-hostinger-premium.yml','main','completed','success','workflow_run');
$dev=$run(22,'full-project-validation.yml','feature/test','completed','failure','pull_request');
$admin=$run(18,'admin-hostinger-deploy.yml','main','completed','success','workflow_dispatch');
$main=$run(21,'full-project-validation.yml');
$fetchCount=0;$offline=false;
$fetch=static function(array $paths,string $token) use (&$fetchCount,&$offline,$public,$verified,$dev,$admin,$main): array {
    $fetchCount++;if($offline) return [];
    $out=[];
    foreach($paths as $key=>$path) {
        if($key==='recent') $out[$key]=['workflow_runs'=>[$dev,$main,$public,$verified,$admin]];
        elseif($key==='full-project-validation.yml') $out[$key]=['workflow_runs'=>[$main]];
        elseif($key==='deploy-hostinger-premium.yml') $out[$key]=['workflow_runs'=>[$public,$verified]];
        elseif($key==='admin-hostinger-deploy.yml') $out[$key]=['workflow_runs'=>[$admin]];
        elseif(str_contains($key,':19:')) $out[$key]=['jobs'=>[['steps'=>[['name'=>'Record verified deployed commit privately for SEO publishing','conclusion'=>'success']]]]];
        elseif(str_contains($key,':20:')) $out[$key]=['jobs'=>[['steps'=>[['name'=>'Record verified deployed commit privately for SEO publishing','conclusion'=>'skipped']]]]];
        elseif(str_contains($key,':18:')) $out[$key]=['jobs'=>[['steps'=>[['name'=>'Upload app only when explicitly approved','conclusion'=>'success']]]]];
    }
    return $out;
};
$fixture=sys_get_temp_dir().'/ith-gh-monitor-'.bin2hex(random_bytes(8));
mkdir($fixture,0700);
try {
    $snapshot=github_monitor_snapshot($fixture,'private-fixture-token',$fetch,$ghNow);
    verify($snapshot['connected']&&$fetchCount===2,'Bounded two-wave workflow fetch');
    verify($snapshot['groups']['deploy-hostinger-premium.yml']['latest']['id']===20&&$snapshot['groups']['deploy-hostinger-premium.yml']['confirmed']['id']===19,'Successful dry run does not mask confirmed deployment');
    verify($snapshot['groups']['admin-hostinger-deploy.yml']['confirmed']['id']===18,'Admin upload evidence');
    verify(!$snapshot['groups']['admin-php-validation.yml']['available'],'Unavailable workflow remains unknown');
    verify(github_monitor_scope($snapshot['runs'][0])==='development','PR failure classified separately');
    verify($snapshot['runs'][0]['duration']===120&&$snapshot['runs'][0]['url']==='https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/22','Duration and trusted run URL');
    $matches=github_monitor_matches($snapshot['runs'],github_monitor_filters(['gh_scope'=>'development','gh_status'=>'failure','gh_from'=>'2026-12-03','gh_to'=>'2026-12-03']));
    verify(count($matches)===1&&$matches[0]['id']===22,'Combined branch/scope/date/result filters');
    $raw=file_get_contents($fixture.'/github-monitor-cache.json');
    verify(!str_contains($raw,'private-fixture-token')&&!str_contains($raw,'untrusted.invalid')&&!str_contains($raw,'not stored'),'Private cache contains only normalized metadata');
    verify(github_monitor_snapshot($fixture,'private-fixture-token',$fetch,$ghNow+60)['connected']&&$fetchCount===2,'Fresh cache avoids requests');
    $offline=true;
    $stale=github_monitor_snapshot($fixture,'private-fixture-token',$fetch,$ghNow+180);
    verify(!$stale['connected']&&$stale['stale']&&count($stale['runs'])===5,'Connection failure visibly uses stale snapshot');
    verify(!github_monitor_snapshot($fixture,'',$fetch,$ghNow+180)['stale'],'Unconfigured token does not disclose old cache');
    verify(!github_monitor_snapshot($fixture,'private-fixture-token',$fetch,$ghNow+86401)['stale'],'Expired cache is not shown as current');
} finally {
    foreach(glob($fixture.'/*')?:[] as $file) unlink($file);
    rmdir($fixture);
}
fwrite(STDOUT,"PASS: GitHub workflow scopes, verified deployments, filtering and bounded cache fallback\n");
