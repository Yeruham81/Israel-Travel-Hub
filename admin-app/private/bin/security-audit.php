<?php
declare(strict_types=1);
namespace ITH\Admin;
if(PHP_SAPI!=='cli') {http_response_code(404);exit(1);}
require_once dirname(__DIR__).'/src/SecurityAudit.php';
ini_set('display_errors','0');
if($argc!==2||$argv[1]!=='--check') {fwrite(STDERR,"Usage: php bin/security-audit.php --check\n");exit(2);}
try {
    $report=security_audit_local(dirname(__DIR__,2));
    echo json_encode($report,JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR).PHP_EOL;
    exit($report['status']==='pass'?0:1);
} catch(\Throwable $e) {fwrite(STDERR,"Local security audit unavailable; no private details printed.\n");exit(1);}
