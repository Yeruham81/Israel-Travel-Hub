<?php
declare(strict_types=1);
namespace ITH\Admin;

use RuntimeException;

const REDIRECT_BEGIN = '# BEGIN ITH MANAGED REDIRECTS';
const REDIRECT_END = '# END ITH MANAGED REDIRECTS';

function redirect_webroot(): string { return dirname(__DIR__,2).'/public_html'; }
function redirect_private(): string { return dirname(__DIR__); }
function can_add_redirect(array $user): bool { return in_array($user['role']??'', ['owner','admin'], true); }

function redirect_read_root(string $root): string {
    $path=$root.'/.htaccess';
    if (is_link($root) || is_link($path) || !is_file($path) || !is_readable($path)) throw new RuntimeException('The root redirect configuration is unavailable.');
    $data=@file_get_contents($path,false,null,0,262145);
    if ($data===false || strlen($data)>262144 || str_contains($data,"\0")) throw new RuntimeException('The root redirect configuration could not be read safely.');
    return $data;
}

/** Inventory explicit permanent redirects in the root file, not an Apache configuration emulator. */
function redirect_inventory(string $data): array {
    $rows=[]; $conditions=[];
    foreach (preg_split('/\r?\n/',$data) as $i=>$line) {
        $s=trim($line);
        if ($s==='' || str_starts_with($s,'#')) continue;
        if (preg_match('/^RewriteCond\s+(.+)$/i',$s,$m)) { $conditions[]=$m[1]; continue; }
        if (preg_match('/^RewriteRule\s+(\S+)\s+(\S+)\s+\[([^\]]+)\]\s*(?:#.*)?$/i',$s,$m)) {
            $flags=explode(',',strtoupper($m[3]));
            if (in_array('R=301',$flags,true) || in_array('REDIRECT=301',$flags,true)) {
                $pattern=trim($m[1],'"'); $target=trim($m[2],'"');
                $source=null;
                if (preg_match('~^\^([A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*)(?:/\?|/)?\$$~D',$pattern,$a)) $source='/'.$a[1].'/';
                $canonical=$conditions!==[] && preg_match('/^%\{HTTP_HOST\}\s+/i',$conditions[0])===1
                    && count($conditions)===1 && in_array($pattern,['^','^(.*)$','^.*$','.*'],true)
                    && in_array($target,['https://www.israel-taxi.com/$1','https://www.israel-taxi.com%{REQUEST_URI}'],true);
                $rows[]=['source'=>$source??$pattern,'target'=>$target,'pattern'=>$pattern,'kind'=>'rewrite','exact'=>$source,'canonical'=>$canonical,'conditional'=>$conditions!==[],'nc'=>in_array('NC',$flags,true),'line'=>$i+1];
            }
        } elseif (preg_match('/^(Redirect|RedirectMatch)\s+(?:301|permanent)\s+(\S+)\s+(\S+)\s*(?:#.*)?$/i',$s,$m)) {
            $kind=strtolower($m[1]);$pattern=trim($m[2],'"');
            $rows[]=['source'=>$pattern,'target'=>trim($m[3],'"'),'pattern'=>$pattern,'kind'=>$kind,'exact'=>null,'canonical'=>false,'conditional'=>false,'nc'=>false,'line'=>$i+1];
        } elseif (preg_match('/^(?:RewriteRule|Redirect(?:Match)?)\b/i',$s) && preg_match('/(?:\b301\b|\bpermanent\b)/i',$s)) {
            // Do not silently drop unfamiliar syntax or try to edit it.
            $rows[]=['source'=>'Complex rule at line '.($i+1),'target'=>$s,'pattern'=>'','kind'=>'unknown','exact'=>null,'canonical'=>false,'conditional'=>true,'nc'=>false,'line'=>$i+1];
        }
        $conditions=[];
    }
    return $rows;
}

/** Friendly inventory labels only; raw patterns remain authoritative for validation. */
function redirect_display_row(array $row): array {
    if ($row['canonical']) return array_replace($row,[
        'source'=>'israel-taxi.com/*',
        'target'=>'www.israel-taxi.com/*',
    ]);
    return $row;
}

function redirect_layout(string $data): array {
    if (substr_count($data,REDIRECT_BEGIN)!==1 || substr_count($data,REDIRECT_END)!==1 ||
        !preg_match('~^'.preg_quote(REDIRECT_BEGIN,'~').'\r?\n(.*?)^'.preg_quote(REDIRECT_END,'~').'(?:\r?\n|$)~ms',$data,$m,PREG_OFFSET_CAPTURE)) {
        throw new RuntimeException('Live redirect writing needs the reviewed managed block.');
    }
    $start=$m[0][1]; $end=$start+strlen($m[0][0]);$body=$m[1][0];
    foreach (preg_split('/\r?\n/',$body) as $line) {
        if (trim($line)==='') continue;
        if (!preg_match('~^  RewriteRule \^[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*/\?\$ /(?:[A-Za-z0-9_-]+/)* \[R=301,L\]$~D',$line)) throw new RuntimeException('The managed redirect block contains an unrecognized line.');
    }
    $prefix=substr($data,0,$start);$suffix=substr($data,$end);
    return ['prefix'=>$prefix,'body'=>$body,'suffix'=>$suffix,'hash'=>hash('sha256',$prefix.$suffix),'eol'=>str_contains($m[0][0],"\r\n")?"\r\n":"\n"];
}
function redirect_layout_hash(string $data): string { return redirect_layout($data)['hash']; }
function redirect_write_layout(string $data,string $private): array {
    $layout=redirect_layout($data);$approval=$private.'/redirects-layout.sha256';
    $expected=!is_link($approval)&&is_file($approval)?trim((string)@file_get_contents($approval,false,null,0,100)):'';
    if (!preg_match('/^[a-f0-9]{64}$/D',$expected) || !hash_equals($expected,$layout['hash'])) throw new RuntimeException('The server redirect configuration must be reviewed before writing.');
    return $layout;
}
function redirect_write_ready(string $data,string $root,string $private): bool {
    try { redirect_write_layout($data,$private); } catch (RuntimeException $e) { return false; }
    return !is_link($private) && is_writable($private) && is_writable($root) && is_writable($root.'/.htaccess');
}

/** Accept same-site paths and canonical absolute URLs; generate only exact ASCII paths. */
function redirect_local_path(string $input,bool $source): string {
    $input=trim($input);
    if (preg_match('~^https://(?:www\.)?israel-taxi\.com(/.*)?$~iD',$input,$m)) $input=$m[1]??'/';
    if (strlen($input)>500 || !preg_match('~^/(?:[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*/?)?$~D',$input)) throw new RuntimeException('Enter a local page URL without a query or fragment.');
    $path=rtrim($input,'/').'/';
    if ($source && $path==='/') throw new RuntimeException('The homepage cannot be redirected.');
    $segment=strtolower(explode('/',trim($path,'/'))[0]);
    if (in_array($segment,['admin','api','assets','images','fonts','data','maps','widgets','private-admin','wp-admin','wp-includes','wp-content'],true)) throw new RuntimeException('Protected system paths cannot be redirected.');
    return $path;
}
function redirect_existing_target(string $target): ?string {
    try { return redirect_local_path($target,false); } catch (RuntimeException $e) { return null; }
}
function redirect_rule_matches(array $row,string $path): bool {
    if ($row['canonical']) return false;
    if ($row['kind']==='unknown') return true;
    if ($row['exact']!==null) return strcasecmp($row['exact'],$path)===0;
    if ($row['kind']==='redirect') {
        $prefix=rtrim($row['pattern'],'/');
        return $prefix==='' || $path===$prefix.'/' || str_starts_with($path,$prefix.'/');
    }
    $pattern=str_replace('~','\~',$row['pattern']);
    $variants=[$path,rtrim($path,'/')];
    foreach ($variants as $value) {
        if ($row['kind']==='rewrite') $value=ltrim($value,'/');
        $match=@preg_match('~'.$pattern.'~D'.($row['nc']?'i':''),$value);
        if ($match!==0) return true; // Includes unrecognized regex syntax.
    }
    return false;
}
function redirect_candidate(string $data,array $layout,string $source,string $target,string $root): string {
    $source=redirect_local_path($source,true);$target=redirect_local_path($target,false);
    if (strcasecmp($source,$target)===0) throw new RuntimeException('Source and destination must differ.');
    foreach (redirect_inventory($data) as $row) {
        if (redirect_rule_matches($row,$source)) throw new RuntimeException('An existing redirect may already cover this source.');
        if (redirect_rule_matches($row,$target)) throw new RuntimeException('Choose a final destination that does not redirect.');
        $previous=redirect_existing_target($row['target']);
        if ($previous!==null && strcasecmp($previous,$source)===0) throw new RuntimeException('This source is already a redirect destination. Avoid creating a chain.');
    }
    // Only point at an existing static page on this website, not a script or external domain.
    $targetFile=$root.$target.'index.html';
    $real=realpath($targetFile);$realRoot=realpath($root);
    if ($real===false || $realRoot===false || !is_file($real) || !str_starts_with($real,$realRoot.'/')) throw new RuntimeException('The destination must be an existing published page.');
    // Avoid overriding pages that are still present in the current sitemap.
    $sitemap=@file_get_contents($root.'/sitemap.xml',false,null,0,1048577);
    if ($sitemap===false || strlen($sitemap)>1048576 || !str_contains($sitemap,'<urlset')) throw new RuntimeException('The current sitemap could not be checked.');
    if (preg_match_all('~<loc>\s*([^<]+)\s*</loc>~i',$sitemap,$locations)) {
        foreach ($locations[1] as $url) {
            $p=redirect_existing_target(html_entity_decode(trim($url),ENT_QUOTES|ENT_XML1,'UTF-8'));
            if ($p!==null && strcasecmp($p,$source)===0) throw new RuntimeException('The source is still listed in the current sitemap. Retire the page first.');
        }
    } else throw new RuntimeException('The current sitemap could not be checked.');
    $eol=$layout['eol'];
    return $layout['prefix'].REDIRECT_BEGIN.$eol.$layout['body'].'  RewriteRule ^'.trim($source,'/').'/?$ '.$target.' [R=301,L]'.$eol.REDIRECT_END.$eol.$layout['suffix'];
}

/** Locked, backed-up atomic replacement. No changes outside the reviewed block. */
function redirect_add_live(array $user,string $source,string $target,?string $root=null,?string $private=null): void {
    if (!can_add_redirect($user)) throw new RuntimeException('Only the owner or an administrator may add live redirects.');
    $root??=redirect_webroot();$private??=redirect_private();
    $source=redirect_local_path($source,true);$target=redirect_local_path($target,false);
    if (is_link($private) || !is_dir($private) || !is_writable($private)) throw new RuntimeException('The private redirect workspace is unavailable.');
    $lockPath=$private.'/redirects.lock';
    if (is_link($lockPath)) throw new RuntimeException('The private redirect lock is unavailable.');
    $lock=@fopen($lockPath,'c+b');
    if (!$lock) throw new RuntimeException('Could not lock redirect configuration.');
    $tmp=null;
    try {
        @chmod($lockPath,0600);
        if (!flock($lock,LOCK_EX|LOCK_NB)) throw new RuntimeException('Another redirect change is in progress. Retry shortly.');
        $old=redirect_read_root($root);$layout=redirect_write_layout($old,$private);
        if (!redirect_write_ready($old,$root,$private)) throw new RuntimeException('The root redirect configuration is not writable.');
        $new=redirect_candidate($old,$layout,$source,$target,$root);
        redirect_write_layout($new,$private); // Verify the preserved portion and generated syntax.
        $path=$root.'/.htaccess';$mode=fileperms($path);
        if ($mode===false) throw new RuntimeException('Could not inspect redirect configuration permissions.');
        $dir=$private.'/redirects-backups';
        if (is_link($dir) || (!is_dir($dir) && !@mkdir($dir,0700))) throw new RuntimeException('Could not create a private backup.');
        $backup=$dir.'/htaccess-'.gmdate('Ymd-His').'-'.bin2hex(random_bytes(8)).'.bak';
        $saved=@file_put_contents($backup,$old,LOCK_EX);
        if ($saved!==strlen($old) || !@chmod($backup,0600)) throw new RuntimeException('Could not save the private backup.');
        $tmp=@tempnam($private,'redirect-');
        if ($tmp===false || dirname($tmp)!==$private || @file_put_contents($tmp,$new)!==strlen($new) || !@chmod($tmp,$mode&0777)) throw new RuntimeException('Could not prepare the updated redirect configuration.');
        clearstatcache(true,$path);
        if (redirect_read_root($root)!==$old) throw new RuntimeException('The root configuration changed concurrently. Reload and retry.');
        if (!@rename($tmp,$path)) throw new RuntimeException('Could not replace the root configuration. No redirect was confirmed.');
        $tmp=null;
    } finally {
        if (is_string($tmp) && is_file($tmp)) @unlink($tmp);
        flock($lock,LOCK_UN);fclose($lock);
    }
}
