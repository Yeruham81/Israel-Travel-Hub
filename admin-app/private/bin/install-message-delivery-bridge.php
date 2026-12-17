<?php
declare(strict_types=1);

/** Explicitly approved one-time activation, not part of ordinary site uploads. */
if (PHP_SAPI!=='cli') exit(1);
umask(0077);
require_once __DIR__.'/../src/MessageDelivery.php';

use function ITH\Admin\message_delivery_patch_quote;
use function ITH\Admin\message_delivery_read;
use function ITH\Admin\message_delivery_state_path;
use function ITH\Admin\message_delivery_write_state;
use const ITH\Admin\MESSAGE_DELIVERY_FALLBACK;

$private=dirname(__DIR__);
$web=dirname($private).'/public_html';
$target=$web.'/api/_internal/quote.php';
$tmp=null;$exitCode=0;
try {
    if (basename(dirname($web))!=='israel-taxi.com'||!is_file($web.'/.ith-static-deploy-ok')||is_file($web.'/wp-config.php')||!is_file($target)||is_link($target)||is_link(dirname($target)))
        throw new RuntimeException('Unexpected quote delivery location; no changes made.');
    $source=file_get_contents($target);
    if (!is_string($source)||!str_contains($source,'ITH_TURNSTILE_BRIDGE_V1')||!str_contains($source,'send_with_enquiry_archive'))
        throw new RuntimeException('Existing production form protections could not be verified.');
    $patched=message_delivery_patch_quote($source);
    $state=message_delivery_state_path();
    if (is_link($state)||((file_exists($state)||is_file($state))&&!message_delivery_read($state)['configured']))
        throw new RuntimeException('Existing recipient settings are invalid; resolve them before activation.');
    if ($patched!==$source) {
        $backups=$private.'/quote-bridge-backups';
        if (is_link($backups)||(!is_dir($backups)&&!mkdir($backups,0700,true)))
            throw new RuntimeException('Unable to create private quote backup.');
        $backup=$backups.'/quote-'.hash('sha256',$source).'.php';
        if (is_link($backup)) throw new RuntimeException('Invalid backup location.');
        if (!file_exists($backup)) {
            if (file_put_contents($backup,$source,LOCK_EX)!==strlen($source)||!chmod($backup,0600)) throw new RuntimeException('Could not back up quote endpoint.');
        }
        if (hash_file('sha256',$backup)!==hash('sha256',$source)) throw new RuntimeException('Quote backup verification failed.');
        $tmp=tempnam($private,'.quote-recipient-');
        if ($tmp===false||file_put_contents($tmp,$patched,LOCK_EX)!==strlen($patched)||!chmod($tmp,fileperms($target)&0777))
            throw new RuntimeException('Could not prepare updated quote endpoint.');
        if (!function_exists('exec')) throw new RuntimeException('PHP lint is unavailable.');
        $lintOutput=[];$status=1;
        exec(escapeshellarg(PHP_BINARY).' -l '.escapeshellarg($tmp).' 2>&1',$lintOutput,$status);
        if ($status!==0) throw new RuntimeException('Updated quote endpoint failed PHP lint.');
        if (file_get_contents($target)!==$source) throw new RuntimeException('Quote endpoint changed during activation.');
    }
    // Preserve the server's preconfigured recipient list and any later owner edits.
    if (!file_exists($state)) message_delivery_write_state([MESSAGE_DELIVERY_FALLBACK],$state);
    if ($patched!==$source&&!rename($tmp,$target)) throw new RuntimeException('Could not install quote endpoint.');
    echo "Message delivery recipient settings activated.\n";
} catch (Throwable $e) {
    fwrite(STDERR,$e->getMessage()."\n");$exitCode=1;
} finally { if (is_string($tmp)&&is_file($tmp)) @unlink($tmp); }
exit($exitCode);
