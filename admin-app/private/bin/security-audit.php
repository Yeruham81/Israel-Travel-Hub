<?php
declare(strict_types=1);
namespace ITH\Admin;
if(PHP_SAPI!=='cli'){http_response_code(404);exit(1);}
require_once dirname(__DIR__).'/src/SecurityAuditState.php';
ini_set('display_errors','0');
if($argc!==2||!in_array($argv[1],['--check','--tick','--enable','--disable'],true)){
    fwrite(STDERR,"Usage: php bin/security-audit.php --check|--tick|--enable|--disable\n");exit(2);
}
try{
    $private=dirname(__DIR__);$now=time();
    if($argv[1]==='--check'){
        $report=security_audit_local(dirname($private));
        echo json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR).PHP_EOL;
        exit($report['status']==='pass'?0:1);
    }
    if($argv[1]==='--enable'||$argv[1]==='--disable'){
        security_set_enabled($private,$argv[1]==='--enable',$now);
        echo "Security audit activation updated.\n";exit(0);
    }
    $result=security_tick($private,$now);
    if(!in_array($result,['idle','disabled','busy'],true))echo 'Security audit: '.$result.PHP_EOL;
    exit($result==='failed'?1:0);
}catch(\Throwable $e){fwrite(STDERR,"Security audit unavailable; no private details printed.\n");exit(1);}
