<?php
declare(strict_types=1);

// This test runs only in CI with the disposable MySQL configuration.
// No real credentials, HTTP requests to Brevo, or customer data.
$root = sys_get_temp_dir().'/ith-quote-test-'.bin2hex(random_bytes(8));
$internal=$root.'/public_html/api/_internal';
$private=$root.'/private-admin';
$source=dirname(__DIR__).'/private';
$fixtures=dirname(__DIR__).'/quote-bridge/fixtures';
function verify_quote(bool $ok,string $message): void {
    if (!$ok) throw new RuntimeException('FAIL: '.$message);
}
function cleanup_quote(string $dir): void {
    if (!is_dir($dir)) return;
    foreach (new FilesystemIterator($dir, FilesystemIterator::SKIP_DOTS) as $item) {
        if ($item->isDir() && !$item->isLink()) cleanup_quote($item->getPathname());
        else unlink($item->getPathname());
    }
    rmdir($dir);
}
$ids=[];
try {
    mkdir($internal,0700,true);
    mkdir($private.'/src',0700,true);
    verify_quote(hash_file('sha256',$fixtures.'/quote.php')==='0962c2fc64cb2b997b4e7d75e3dc417190588d3fee9bc466e6b3c6a65ed8f2ee','Exact supplied quote fixture');
    verify_quote(hash_file('sha256',$fixtures.'/shared.php')==='6dda65687356b47a6ea5b20e51d6647657bac4538d875f64fa52b8a26cb17dab','Exact supplied validation fixture');
    copy($fixtures.'/quote.php',$internal.'/quote.php');
    copy($fixtures.'/shared.php',$internal.'/shared.php');
    copy($source.'/src/Core.php',$private.'/src/Core.php');
    copy($source.'/src/Ingestion.php',$private.'/src/Ingestion.php');
    copy($source.'/src/TechnicalLog.php',$private.'/src/TechnicalLog.php');
    copy($source.'/src/Turnstile.php',$private.'/src/Turnstile.php');
    copy($source.'/config.php',$private.'/config.php');
    // Synthetic metadata exercises validation and email formatting without
    // implying these are the complete live form options.
    file_put_contents($internal.'/form-options.json',json_encode([
        'destinations'=>['jerusalem'=>'Jerusalem'],
        'driver'=>['intercity'=>'Intercity transfer'],
        'ports'=>['haifa'=>'Haifa','ashdod'=>'Ashdod'],
        'itineraries'=>['haifa'=>['test-route'=>'Test itinerary']],
    ],JSON_THROW_ON_ERROR));
    $patch=dirname(__DIR__).'/quote-bridge/quote.php.patch';
    $cmd='patch --batch --fuzz=0 -p1 -d '.escapeshellarg($internal).' -i '.escapeshellarg($patch);
    exec($cmd,$output,$exit);
    verify_quote($exit===0,'Exact production patch applies: '.implode(' ',$output));
    $patch=dirname(__DIR__).'/quote-bridge/turnstile.patch';
    exec('patch --batch --fuzz=0 -p1 -d '.escapeshellarg($internal).' -i '.escapeshellarg($patch),$output,$exit);
    verify_quote($exit===0,'Turnstile patch applies after archive patch: '.implode(' ',$output));
    exec(escapeshellarg(PHP_BINARY).' -l '.escapeshellarg($internal.'/quote.php'),$output,$exit);
    verify_quote($exit===0,'Patched PHP syntax');
    require $private.'/src/Core.php';
    require $private.'/src/Ingestion.php';
    require $internal.'/quote.php';
    $db=\ITH\Admin\db();
    $baseline=(int)$db->query('SELECT COUNT(*) FROM admin_enquiries')->fetchColumn();
    $cfg=['QUOTE_DELIVERY_ENABLED'=>true,'BREVO_API_KEY'=>'CI-mock-only','STORAGE_DIR'=>$root.'/ledger'];
    $server=['REQUEST_METHOD'=>'POST','HTTP_HOST'=>'www.example.test','HTTP_ORIGIN'=>'https://www.example.test',
        'CONTENT_TYPE'=>'application/json','REMOTE_ADDR'=>'192.0.2.42'];
    $date=(new DateTimeImmutable('+7 days',new DateTimeZone('Asia/Jerusalem')))->format('Y-m-d');
    $contact=['name'=>'Fixture Visitor','email'=>'fixture@example.test','subject'=>'Test subject','message'=>'Test message','consent'=>true];
    $common=['name'=>'Fixture Visitor','email'=>'fixture@example.test','phone'=>'','date'=>$date,'passengers'=>'2','notes'=>'','consent'=>true];
    $requests=[
        ['kind'=>'contact','fields'=>$contact],
        ['kind'=>'transfer','fields'=>$common+['time'=>'12:00','flight'=>'','destinationId'=>'jerusalem','otherDestination'=>'','address'=>'','suitcases'=>'2','carryOns'=>'1']],
        ['kind'=>'driver','fields'=>$common+['serviceId'=>'intercity','time'=>'','pickup'=>'Test pickup','dropoff'=>'Test dropoff','luggage'=>'','itinerary'=>'']],
        ['kind'=>'shore','portId'=>'haifa','fields'=>$common+['country'=>'','ship'=>'Test ship','pickupTime'=>'10:00','allAboardDate'=>$date,'allAboardTime'=>'17:00','itineraryId'=>'test-route','otherItinerary'=>'']],
    ];
    $make=static function(array $request,int $i):array {
        return ['requestId'=>sprintf('8e1c0e2a-1234-4abc-8123-%012d',$i),
            'website'=>'','sourcePath'=>'/test-fixture/','sourceTitle'=>'Test page','request'=>$request];
    };
    $calls=0;
    $sender=function(array $draft,string $key)use($db,&$calls):array {
        $calls++;
        $q=$db->prepare('SELECT delivery_status FROM admin_enquiries WHERE request_id=?');
        $q->execute([$draft['requestId']]);
        verify_quote($q->fetchColumn()==='pending','Saved before calling mock Brevo');
        verify_quote($key==='CI-mock-only','No real credentials');
        return $calls===4?['error'=>'BREVO_TIMEOUT']:['accepted'=>true];
    };
    $submit=static fn(array $p,array $srv)=>ith_quote_request($cfg,$srv,json_encode($p,JSON_THROW_ON_ERROR),$sender);
    foreach($requests as $i=>$request){
        $p=$make($request,$i+1);
        $ids[]=$p['requestId'];
        $answer=$submit($p,$server);
        verify_quote($answer[0]===($i===3?502:200),'Existing response for '.$request['kind']);
        $row=\ITH\Admin\query_one('SELECT kind,payload_json,delivery_status,source_path FROM admin_enquiries WHERE request_id=?',[$p['requestId']]);
        verify_quote($row!==null && $row['kind']===$request['kind'] && $row['source_path']==='/test-fixture/','Source and kind persisted');
        $saved=json_decode($row['payload_json'],true,32,JSON_THROW_ON_ERROR);
        verify_quote($saved['request']==$request,'All original validated fields persisted regardless of JSON object key order');
        verify_quote($row['delivery_status']===($i===3?'BREVO_TIMEOUT':'accepted'),'Technical delivery result persisted');
        $previous=$calls;
        verify_quote($submit($p,$server)[0]===$answer[0] && $calls===$previous,'Retry replays result without another send');
    }
    $p=$make($requests[0],1); $p['request']['fields']['message']='Changed';
    verify_quote($submit($p,$server)[0]===409,'Edited retry rejected');
    $p=$make($requests[0],10);$p['website']='bot-filled';
    verify_quote($submit($p,$server)[0]===400,'Honeypot blocked before archive');
    $p=$make($requests[0],11);$p['request']['fields']['consent']=false;
    verify_quote($submit($p,$server)[0]===400,'Consent checked before archive');
    $p=$make($requests[0],12);$p['request']['fields']['email']='invalid';
    verify_quote($submit($p,$server)[0]===400,'Invalid email blocked before archive');
    $p=$make($requests[0],13);$p['request']['fields']['unexpected']='test';
    verify_quote($submit($p,$server)[0]===400,'Unexpected field rejected');
    $p=$make($requests[0],14);
    verify_quote($submit($p,array_replace($server,['HTTP_ORIGIN'=>'https://other.example.test']))[0]===403,'Foreign origin rejected');
    verify_quote($calls===4,'Invalid attempts never sent to provider');
    verify_quote((int)$db->query('SELECT COUNT(*) FROM admin_enquiries')->fetchColumn()===$baseline+4,'Invalid attempts not archived');
    $p=$make($requests[0],5);$ids[]=$p['requestId'];
    verify_quote($submit($p,$server)[0]===200,'Fifth valid attempt accepted');
    $p=$make($requests[0],6);
    verify_quote($submit($p,$server)[0]===429,'Existing rate limit applied before archive');
    verify_quote($calls===5 && (int)$db->query('SELECT COUNT(*) FROM admin_enquiries')->fetchColumn()===$baseline+5,'Blocked attempt neither sent nor archived');
    $offStatus=ith_quote_request($cfg,['REQUEST_METHOD'=>'GET'],'');
    verify_quote($offStatus[1]['turnstile']===['enabled'=>false],'No Cloudflare key or verification by default');
    $cfg['STORAGE_DIR']=$root.'/turnstile-ledger';
    file_put_contents($private.'/turnstile-keys.php',"<?php return ['site_key'=>'test-site-key','secret_key'=>'test-secret-key','hostnames'=>['www.example.test']];");
    file_put_contents($root.'/public_html/turnstile-integration-v1.txt',"ITH_TURNSTILE_FRONTEND_V1\n");
    $owner=\ITH\Admin\query_one("SELECT id,role FROM admin_users WHERE role='owner' ORDER BY id LIMIT 1");
    verify_quote($owner!==null && \ITH\Admin\turnstile_ready(),'Installation markers and keys enable the owner control');
    \ITH\Admin\turnstile_write_mode($owner,true);
    verify_quote(\ITH\Admin\turnstile_mode()==='on','Owner switch enables server verification');
    $status=ith_quote_request($cfg,['REQUEST_METHOD'=>'GET'],'');
    verify_quote($status[1]['turnstile']===['enabled'=>true,'siteKey'=>'test-site-key'],'Only public site key exposed');
    $verifyCalls=0;
    $verify=function(string $secret,string $token)use(&$verifyCalls):array {
        $verifyCalls++;
        verify_quote($secret==='test-secret-key','Secret used only on server');
        return ['success'=>$token!=='invalid-token','action'=>$token==='wrong-action'?'login':'quote','hostname'=>$token==='wrong-host'?'foreign.example':'www.example.test'];
    };
    $protected=static fn(array $p,?string $token=null)=>ith_quote_request($cfg,$token===null?$server:array_replace($server,['HTTP_X_ITH_TURNSTILE_TOKEN'=>$token]),json_encode($p,JSON_THROW_ON_ERROR),$sender,$verify);
    $p=$make($requests[0],21);$ids[]=$p['requestId'];
    verify_quote($protected($p)[0]===422 && $verifyCalls===0,'Missing token blocked before provider');
    foreach(['invalid-token','wrong-action','wrong-host'] as $token) {
        verify_quote($protected($p,$token)[0]===422,'Invalid token/hostname/action rejected');
    }
    verify_quote($calls===5,'No rejected challenge sent or archived');
    verify_quote((int)$db->query('SELECT COUNT(*) FROM admin_enquiries')->fetchColumn()===$baseline+5,'Failed verification never archived');
    verify_quote($protected($p,'valid-token')[0]===200 && $calls===6,'Verified request reaches existing delivery');
    $row=\ITH\Admin\query_one('SELECT payload_json,body FROM admin_enquiries WHERE request_id=?',[$p['requestId']]);
    verify_quote($row && !str_contains($row['payload_json'],'valid-token') && !str_contains($row['body'],'valid-token'),'Token not archived or emailed');
    $n=$verifyCalls;
    verify_quote($protected($p)[0]===200 && $verifyCalls===$n && $calls===6,'Existing idempotent result does not redeem token again');
    $p=$make($requests[0],22);$ids[]=$p['requestId'];
    $unavailable=ith_quote_request($cfg,array_replace($server,['HTTP_X_ITH_TURNSTILE_TOKEN'=>'unavailable-token']),json_encode($p,JSON_THROW_ON_ERROR),$sender,static fn()=>null);
    verify_quote($unavailable[0]===503 && $calls===6,'Provider outage fails closed when ON');
    unlink($private.'/turnstile-keys.php');
    verify_quote($protected($p)[0]===503 && $calls===6,'Missing keys do not silently disable active protection');
    \ITH\Admin\turnstile_write_mode($owner,false);
    verify_quote(\ITH\Admin\turnstile_mode()==='off','Owner can disable even when keys are missing');
    verify_quote($protected($p)[0]===200 && $verifyCalls===$n && $calls===7,'Disabling restores original no-token delivery');
    echo "PASS: exact quote patch, four validated form types, archive-before-send, provider failure, retries, honeypot, origin, schema, rate limits and optional Turnstile enforcement\n";
} finally {
    if (isset($db)) {
        $delete=$db->prepare('DELETE FROM admin_enquiries WHERE request_id=?');
        foreach($ids as $id) $delete->execute([$id]);
    }
    cleanup_quote($root);
}
