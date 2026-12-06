#!/usr/bin/env python3
"""Generate trusted release manifests from deployment inputs, never from the live tree."""
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
import time

MAX_FILES=50000
MAX_BYTES=8*1024*1024
MAX_HASH_BYTES=4*1024**3
SCOPES=("static","admin","legacy")
SHA=re.compile(r"^[a-f0-9]{40}$")
DIGEST=re.compile(r"^[a-f0-9]{64}$")
PART=re.compile(r"^[A-Za-z0-9_.@+-]+$")

def allowed(scope,rel):
    p=rel.split("/")
    if len(p)<2 or len(rel)>512 or any(not PART.fullmatch(x) or x in (".","..") for x in p):
        return False
    if scope=="static":
        return p[0]=="public_html" and p[1] not in (
            "admin","api",".well-known",".htaccess",".user.ini",".ith-static-deploy-ok","wp-content","wp-admin","wp-includes"
        ) and rel!="public_html/data/boi-exchange-rates.json" and not any(x.endswith(".php") for x in p)
    if scope=="admin":
        return (p[:2]==["public_html","admin"] and not rel.endswith(".bak") and rel!="public_html/admin/.ith-admin-deploy-ok") or (
            p[0]=="private-admin" and ((p[1] in ("src","bin") and len(p)>2) or rel in ("private-admin/schema.sql","private-admin/config.example.php")))
    return scope=="legacy" and p[0]=="public_html" and (rel in ("public_html/.htaccess","public_html/.user.ini") or p[1]=="api" and len(p)>2)

def safe_file(root,rel):
    p=root/rel
    if p.resolve(strict=True)!=p or not stat.S_ISREG(p.lstat().st_mode):
        raise ValueError("Unsafe release file")
    return p

def digest(p):
    with p.open("rb") as f:
        result=hashlib.sha256()
        for block in iter(lambda:f.read(1024*1024),b""): result.update(block)
        return result.hexdigest()

def sources(root,scope):
    bases={"static":[(root,"public_html")],"admin":[(root/"web","public_html/admin"),(root/"private/src","private-admin/src"),(root/"private/bin","private-admin/bin")],"legacy":[(root/"public_html/api","public_html/api")]}[scope]
    for base,prefix in bases:
        if not base.is_dir() or base.resolve(strict=True)!=base: raise ValueError("Unsafe release directory")
        for current,dirs,names in os.walk(base,followlinks=False):
            for d in list(dirs):
                rel=prefix+"/"+(Path(current)/d).relative_to(base).as_posix()
                if scope=="static" and rel=="public_html/admin": raise ValueError("Static output overlaps admin")
                if (Path(current)/d).is_symlink(): raise ValueError("Symlink in release")
                if not allowed(scope,rel+"/placeholder"): dirs.remove(d)
            for name in names:
                p=Path(current)/name
                rel=prefix+"/"+p.relative_to(base).as_posix()
                if allowed(scope,rel): yield rel,safe_file(base,p.relative_to(base).as_posix())
    if scope=="admin":
        for name in ("schema.sql","config.example.php"): yield "private-admin/"+name,safe_file(root/"private",name)
    if scope=="legacy":
        for name in (".htaccess",".user.ini"):
            if name==".htaccess" or (root/"public_html"/name).exists(): yield "public_html/"+name,safe_file(root/"public_html",name)

def validate(m,scope):
    if scope not in SCOPES or not isinstance(m,dict) or m.get("version")!=1 or m.get("scope")!=scope or not SHA.fullmatch(str(m.get("revision",""))):
        raise ValueError("Invalid release identity")
    files=m.get("files")
    if not isinstance(files,dict) or not 0<len(files)<=MAX_FILES: raise ValueError("Invalid file count")
    for rel,value in files.items():
        if not allowed(scope,rel) or not isinstance(value,str) or not DIGEST.fullmatch(value): raise ValueError("Invalid entry")
    required={"static":["public_html/index.html"],"admin":["public_html/admin/index.php","public_html/admin/.htaccess","private-admin/schema.sql"],"legacy":["public_html/.htaccess","public_html/api/quote-request/index.php","public_html/api/exchange-rates/index.php"]}[scope]
    if not all(x in files for x in required): raise ValueError("Required entries missing")
    return files

def build(root,scope,revision):
    files={};size=0
    for rel,p in sources(root.resolve(strict=True),scope):
        size+=p.stat().st_size
        if len(files)>=MAX_FILES or size>MAX_HASH_BYTES or rel in files: raise ValueError("Release budget exceeded")
        files[rel]=digest(p)
    m={"version":1,"scope":scope,"revision":revision,"files":files}
    validate(m,scope)
    raw=json.dumps(m,sort_keys=True,separators=(",",":")).encode()
    if len(raw)>MAX_BYTES: raise ValueError("Manifest exceeds budget")
    return raw

def private_root(domain):
    p=domain/"private-admin"
    if p.resolve(strict=True)!=p or not p.is_dir() or p.stat().st_mode&0o077: raise ValueError("Unsafe private location")
    return p

def atomic(path,raw):
    fd,tmp=tempfile.mkstemp(prefix=".security-manifest-",dir=path.parent)
    try:
        with os.fdopen(fd,"wb") as f:
            os.fchmod(f.fileno(),0o600);f.write(raw);f.flush();os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)

def pending(domain,scope,revision):
    if scope not in SCOPES or not SHA.fullmatch(revision): raise ValueError("Invalid target")
    atomic(private_root(domain)/("security-"+scope+".pending"),revision.encode())

def publish(domain,scope,revision,raw):
    p=private_root(domain);marker=p/("security-"+scope+".pending")
    if safe_file(p,marker.name).read_bytes()!=revision.encode(): raise ValueError("No matching pending release")
    if len(raw)>MAX_BYTES: raise ValueError("Manifest exceeds budget")
    m=json.loads(raw);files=validate(m,scope)
    if m["revision"]!=revision: raise ValueError("Wrong revision")
    start=time.monotonic();size=0
    for rel,value in files.items():
        path=safe_file(domain,rel);size+=path.stat().st_size
        if size>MAX_HASH_BYTES or time.monotonic()-start>120 or digest(path)!=value: raise ValueError("Release incomplete or mismatch")
    if marker.read_bytes()!=revision.encode(): raise ValueError("Release changed during verification")
    atomic(p/("security-"+scope+".json"),raw);marker.unlink()
    print("Security manifest verified:",scope,len(files),"files",flush=True)

def main():
    action,location,scope,revision=sys.argv[1:]
    if scope not in SCOPES or not SHA.fullmatch(revision): raise ValueError("Invalid parameters")
    root=Path(location)
    if action=="build": sys.stdout.buffer.write(build(root,scope,revision))
    elif action=="pending": pending(root,scope,revision)
    elif action=="publish": publish(root,scope,revision,sys.stdin.buffer.read(MAX_BYTES+1))
    else: raise ValueError("Unknown operation")

if __name__=="__main__":
    try: main()
    except Exception:
        print("Security manifest operation failed; pending release not accepted.",file=sys.stderr);sys.exit(1)
