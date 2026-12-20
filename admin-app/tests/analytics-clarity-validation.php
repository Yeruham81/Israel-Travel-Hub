<?php
declare(strict_types=1);
namespace ITH\Admin;
require_once dirname(__DIR__).'/private/src/AnalyticsClarity.php';
function check_clarity(bool $ok,string $label): void { if (!$ok) throw new \RuntimeException($label); }
$payload=[
    ['metricName'=>'Traffic','information'=>[
        ['Url'=>'https://www.israel-taxi.com/airport-transfers/','totalSessionCount'=>'12','totalBotSessionCount'=>'1'],
        ['Url'=>'https://www.israel-taxi.com/airport-transfers/?private=secret','totalSessionCount'=>'5'],
        ['Url'=>'https://other.example/','totalSessionCount'=>'8'],
        ['Url'=>'https://www.israel-taxi.com/admin/','totalSessionCount'=>'9']]],
    ['metricName'=>'DeadClickCount','information'=>[['Url'=>'https://www.israel-taxi.com/airport-transfers/','sessionsWithMetricPercentage'=>25,'subTotal'=>'4']]],
    ['metricName'=>'ScrollDepth','information'=>[['Url'=>'https://www.israel-taxi.com/airport-transfers/','averageScrollDepth'=>65]]],
];
$p=clarity_parse($payload,'pages');
check_clarity(count($p['rows'])===1&&$p['omitted']===3,'scope');
check_clarity($p['rows']['/airport-transfers/']['sessions']===12&&$p['rows']['/airport-transfers/']['dead']===25.0,'metrics');
check_clarity(!isset($p['rows']['/airport-transfers/']['rage']),'unknown is not zero');
check_clarity(!str_contains(json_encode($p,JSON_THROW_ON_ERROR),'secret'),'no raw query');
try { clarity_parse([['metricName'=>'ScrollDepth','information'=>[['averageScrollDepth'=>101]]]],'overall');throw new \RuntimeException('invalid accepted'); }
catch (AnalyticsRemoteError $e) { check_clarity($e->getMessage()==='invalid_response','invalid rejected'); }
$root=sys_get_temp_dir().'/ith-clarity-'.bin2hex(random_bytes(8));
mkdir($root,0700);
try {
    $calls=0;$http=static function($url,$headers,$body) use (&$calls): array {
        $calls++;
        check_clarity(str_contains($url,'numOfDays=1')&&$body===null,'request scope');
        return [['metricName'=>'Traffic','information'=>[['totalSessionCount'=>'2','Url'=>'https://www.israel-taxi.com/','Device'=>'Mobile']]]];
    };
    $now=time();
    check_clarity(clarity_collect($root,$now,$http,static fn()=>true)['status']==='disabled'&&$calls===0,'disabled');
    file_put_contents($root.'/clarity-token.txt','abc.def.ghi');
    $observed=[];$observe=static function($scope,$status,$error) use (&$observed): void {$observed[]=[$scope,$status,$error];};
    check_clarity(clarity_collect($root,$now,$http,static fn()=>true,$observe)['data']===3&&$calls===3&&count($observed)===3,'three scopes observed');
    check_clarity(clarity_collect($root,$now,$http,static fn()=>true,$observe)['data']===0&&$calls===3&&count($observed)===3,'quota skip cannot create success evidence');
    $failed=clarity_collect($root,$now+43200,static function(){throw new AnalyticsRemoteError('http_429');},static fn()=>true,$observe);
    check_clarity($failed['failed']===1&&count(clarity_history($root,'overall'))===2,'failed snapshot preserves history');
    check_clarity(count($observed)===4&&$observed[3]===['overall','failed','http_429'],'failure reports exact scope and safe error; deferred scopes not observed');
} finally {
    foreach (glob($root.'/clarity-snapshots/*')?:[] as $f) unlink($f);
    if (is_dir($root.'/clarity-snapshots')) rmdir($root.'/clarity-snapshots');
    if (is_file($root.'/clarity-token.txt')) unlink($root.'/clarity-token.txt');
    rmdir($root);
}
echo "Clarity validation passed.\n";

