<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;
require_once __DIR__.'/SecurityIntegrity.php';

const LEGACY_ROOT_CONFIG='public_html/.htaccess';

function security_legacy_approved_root(string $private,string $data): array {
    if (realpath($private)!==$private || security_manifest_pending($private,'legacy'))
        throw new RuntimeException('Legacy security verification is pending or unavailable.');
    $m=security_manifest_read($private,'legacy');
    if ($m===null || !hash_equals($m['files'][LEGACY_ROOT_CONFIG],hash('sha256',$data)))
        throw new RuntimeException('The root configuration does not match its approved security signature. Review it before changing redirects.');
    return $m;
}

/** Prepare a private same-filesystem file; never publish partially written JSON. */
function security_legacy_temp(string $private,string $bytes): string {
    $tmp=@tempnam($private,'.legacy-');
    if ($tmp===false || dirname($tmp)!==$private) {
        if (is_string($tmp)) @unlink($tmp);
        throw new RuntimeException('Cannot prepare private security state.');
    }
    $ok=false;$fp=null;
    try {
        if (!@chmod($tmp,0600) || !($fp=@fopen($tmp,'wb')) ||
            fwrite($fp,$bytes)!==strlen($bytes) || !fflush($fp) || !fsync($fp))
            throw new RuntimeException('Cannot persist private security state.');
        $ok=true;return $tmp;
    } finally {
        if (is_resource($fp)) fclose($fp);
        if (!$ok) @unlink($tmp);
    }
}

function security_legacy_json(array $m): string {
    return json_encode($m,JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR)."\n";
}

/** Use exclusive marker creation. An interrupted transaction is never auto-approved. */
function security_legacy_begin(string $private,string $record): void {
    $marker=$private.'/security-legacy.pending';
    $fp=@fopen($marker,'xb');
    if (!$fp) throw new RuntimeException('Another legacy security update is pending.');
    try {
        if (!@chmod($marker,0600) || fwrite($fp,$record)!==strlen($record) ||
            !fflush($fp) || !fsync($fp))
            throw new RuntimeException('Cannot persist pending legacy security state.');
    } finally { fclose($fp); }
}

/** Called under redirects.lock, after the ordinary redirect validation and backup.
 * No caller-supplied hash may be substituted for the actual reviewed candidate.
 */
function security_legacy_replace_root(string $root,string $private,string $old,string $new,string $prepared): void {
    $m=security_legacy_approved_root($private,$old);
    $beforeLayout=redirect_layout($old);$afterLayout=redirect_layout($new);
    foreach (['prefix','suffix','eol'] as $part)
        if ($beforeLayout[$part]!==$afterLayout[$part])
            throw new RuntimeException('The reviewed configuration boundary would change.');
    $next=$m;$next['files'][LEGACY_ROOT_CONFIG]=hash('sha256',$new);
    $manifest=$private.'/security-legacy.json';$pending=$private.'/security-legacy.pending';
    $tmp=security_legacy_temp($private,security_legacy_json($next));
    $record=security_legacy_json(['kind'=>'redirect-change','revision'=>$m['revision'],
        'before'=>$m['files'][LEGACY_ROOT_CONFIG],'after'=>$next['files'][LEGACY_ROOT_CONFIG]]);
    try {
        if (redirect_read_root($root)!==$old || security_legacy_approved_root($private,$old)!==$m ||
            is_link($prepared) || !is_file($prepared) || @file_get_contents($prepared)!==$new)
            throw new RuntimeException('Configuration changed concurrently.');
        security_legacy_begin($private,$record);
        // From this point, any exception leaves the pending marker for explicit review.
        if (redirect_read_root($root)!==$old || security_manifest_read($private,'legacy')!==$m ||
            !@rename($prepared,$root.'/.htaccess'))
            throw new RuntimeException('Redirect security update interrupted; review required.');
        if (redirect_read_root($root)!==$new || security_manifest_read($private,'legacy')!==$m ||
            is_link($pending) || @file_get_contents($pending)!==$record ||
            !@rename($tmp,$manifest))
            throw new RuntimeException('Redirect signature update interrupted; review required.');
        if (security_manifest_read($private,'legacy')!==$next ||
            redirect_read_root($root)!==$new || @file_get_contents($pending)!==$record ||
            !@unlink($pending))
            throw new RuntimeException('Redirect verification interrupted; review required.');
    } finally {
        if (is_file($tmp) && !is_link($tmp)) @unlink($tmp);
    }
}

/** One-time initialization from a separately reviewed, exact list, not live-derived hashes. */
function security_legacy_initialize(string $domain,array $files,string $revision): void {
    $private=$domain.'/private-admin';$root=$domain.'/public_html';
    if (realpath($domain)!==$domain || realpath($private)!==$private ||
        realpath($root)!==$root || (fileperms($private)&0077)!==0 ||
        !preg_match('/^[a-f0-9]{40}$/D',$revision))
        throw new RuntimeException('Unsafe baseline location or revision.');
    $lockPath=$private.'/redirects.lock';
    if (is_link($lockPath)) throw new RuntimeException('Unsafe redirect lock.');
    $lock=@fopen($lockPath,'c+b');
    if (!$lock) throw new RuntimeException('Cannot lock legacy initialization.');
    $tmp=null;
    try {
        if (!@chmod($lockPath,0600) || !flock($lock,LOCK_EX|LOCK_NB))
            throw new RuntimeException('Redirect update in progress.');
        $manifest=$private.'/security-legacy.json';$pending=$private.'/security-legacy.pending';
        if (file_exists($manifest)||is_link($manifest)||file_exists($pending)||is_link($pending))
            throw new RuntimeException('Existing legacy baseline or pending update; refusing to overwrite.');
        foreach ([LEGACY_ROOT_CONFIG,'public_html/api/quote-request/index.php','public_html/api/exchange-rates/index.php'] as $required)
            if (!isset($files[$required])) throw new RuntimeException('Required reviewed entry missing.');
        if (count($files)>1000) throw new RuntimeException('Legacy baseline exceeds scope.');
        foreach ($files as $rel=>$hash) {
            if (!security_manifest_allowed('legacy',$rel) || !is_string($hash) || !preg_match('/^[a-f0-9]{64}$/D',$hash))
                throw new RuntimeException('Invalid reviewed entry.');
            $p=$domain.'/'.$rel;
            if (realpath($p)!==$p || !is_file($p) || !hash_equals($hash,(string)@hash_file('sha256',$p)))
                throw new RuntimeException('Reviewed legacy file differs or is missing: '.$rel);
        }
        if (realpath($root.'/api')!==$root.'/api') throw new RuntimeException('Unsafe API directory.');
        $seen=0;
        $it=new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root.'/api',\FilesystemIterator::SKIP_DOTS),\RecursiveIteratorIterator::SELF_FIRST);
        foreach ($it as $f) {
            if (++$seen>2000 || $f->isLink()) throw new RuntimeException('Unsafe or excessive API inventory.');
            if ($f->isDir()) continue;
            $rel='public_html/api/'.substr($f->getPathname(),strlen($root.'/api/'));
            if (!$f->isFile() || !isset($files[$rel])) throw new RuntimeException('Unreviewed API entry.');
        }
        if ((file_exists($root.'/.user.ini') || is_link($root.'/.user.ini')) && !isset($files['public_html/.user.ini']))
            throw new RuntimeException('Unreviewed .user.ini.');
        redirect_layout(redirect_read_root($root));
        $m=['version'=>1,'scope'=>'legacy','revision'=>$revision,'files'=>$files];
        $tmp=security_legacy_temp($private,security_legacy_json($m));
        $record=security_legacy_json(['kind'=>'baseline-initialize','revision'=>$revision]);
        security_legacy_begin($private,$record);
        // Publication under the shared lock; an interruption leaves pending state.
        if (file_exists($manifest)||is_link($manifest)||!@rename($tmp,$manifest))
            throw new RuntimeException('Cannot install reviewed baseline.');
        $tmp=null;
        foreach ($files as $rel=>$hash) {
            $p=$domain.'/'.$rel;clearstatcache(true,$p);
            if (realpath($p)!==$p || !is_file($p) || !hash_equals($hash,(string)@hash_file('sha256',$p)))
                throw new RuntimeException('Baseline changed during installation.');
        }
        if (security_manifest_read($private,'legacy')!==$m || is_link($pending) ||
            @file_get_contents($pending)!==$record || !@unlink($pending))
            throw new RuntimeException('Installed baseline needs manual review.');
    } finally {
        if (is_string($tmp)) @unlink($tmp);
        flock($lock,LOCK_UN);fclose($lock);
    }
}
