<?php
declare(strict_types=1);
namespace ITH\Admin;

if (PHP_SAPI!=='cli') {http_response_code(404);exit(1);}
require_once dirname(__DIR__).'/src/Redirects.php';
ini_set('display_errors','0');
if ($argc!==2 || $argv[1]!=='--initialize') {
    fwrite(STDERR,"Usage: php bin/security-legacy-baseline.php --initialize\n");exit(2);
}
// Reviewed archive (2026-12-07), plus independently reconstructed quote bridge
// and exact shared.php fixture from the reviewed repository. Never derive
// approval from the production tree. Any later external change needs review.
$files=[
    'public_html/.htaccess'=>'c314fcf9c96afbce9bb61692bcffa59b3dc47a3e87b4230c7d1377ca1d281be8',
    'public_html/api/.htaccess'=>'c3a1455b87aebcdabe15b7688364d7574155bb8d1665205907a38099c6f90aaf',
    'public_html/api/_internal/.htaccess'=>'5be7c66bb7cba559e47e0eac61b1bb9232ab714371b77109d19b8672e57b644a',
    'public_html/api/_internal/form-options.json'=>'09e477d294c6a56af9ce5b356d68ce759c089e70eb545e6ab6e0b04594466091',
    'public_html/api/_internal/fx.php'=>'bd2a4fb8f3c17f73b2c23e55fcde43f5f6a3350500f4a33f088f0c3a40a441fc',
    'public_html/api/_internal/quote.php'=>'99415d370e55c8062a0135bbb12e6b915469ccccae55babb3db092e5fb0eb821',
    'public_html/api/_internal/shared.php'=>'6dda65687356b47a6ea5b20e51d6647657bac4538d875f64fa52b8a26cb17dab',
    'public_html/api/exchange-rates/.htaccess'=>'158910cf29a56cb72b0159da317a7dfecc88b1ab418e7327de80e919e5e36d7c',
    'public_html/api/exchange-rates/index.php'=>'7dca254948fc3f6083fe69b2646c33356ff35c70c47e2aa372ec86a20b22abcc',
    'public_html/api/quote-request/.htaccess'=>'158910cf29a56cb72b0159da317a7dfecc88b1ab418e7327de80e919e5e36d7c',
    'public_html/api/quote-request/index.php'=>'0467904f50c1a12281787fc72307a6fb8374716efc0610f6d1d12da06ec7a3a3',
];
try {
    $private=dirname(__DIR__);
    $m=security_manifest_read($private,'admin');
    $self='private-admin/bin/security-legacy-baseline.php';
    if (security_manifest_pending($private,'admin') || $m===null ||
        !isset($m['files'][$self]) || !hash_equals($m['files'][$self],(string)hash_file('sha256',__FILE__)))
        throw new \RuntimeException('Installer not covered by the approved admin deployment.');
    security_legacy_initialize(dirname($private),$files,$m['revision']);
    echo "Legacy security baseline installed: ".count($files)." reviewed files.\n";
} catch (\Throwable $e) {
    fwrite(STDERR,"Legacy baseline not installed or requires review; no live-derived approval.\n");exit(1);
}
