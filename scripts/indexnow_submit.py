#!/usr/bin/env python3
"""Submit only verified production URL changes; retain unaccepted work privately."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import time
from urllib.error import HTTPError
from urllib.parse import urljoin
from urllib.request import Request, HTTPRedirectHandler, build_opener
import xml.etree.ElementTree as ET

from indexnow_manifest import ORIGIN, KEY, NS, ROUTE, build_manifest, fingerprint

ENDPOINT = "https://api.indexnow.org/indexnow"
KEY_URL = f"{ORIGIN}/{KEY}.txt"
MAX_BYTES = 8 * 1024 * 1024
BATCH = 1000


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def http(url, payload=None):
    headers = {"User-Agent": "IsraelTaxi-IndexNow/1.0", "Cache-Control": "no-cache"}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
        data = json.dumps(payload).encode("utf-8")
    request = Request(url, data=data, headers=headers)
    try:
        response = build_opener(NoRedirect()).open(request, timeout=12)
    except HTTPError as error:
        response = error
    with response:
        body = response.read(MAX_BYTES + 1)
        if len(body) > MAX_BYTES:
            raise ValueError("HTTP response exceeds size limit")
        return response.code, response.headers, body


def validate_manifest(value):
    if not isinstance(value, dict) or any(
        not isinstance(url, str) or not ROUTE.fullmatch(url)
        or not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest)
        for url, digest in value.items()
    ):
        raise ValueError("Invalid persisted IndexNow manifest")
    return value


def initial_state():
    return {"version": 1, "deployed": {}, "accepted": {}, "removed": [],
            "retry_after": 0, "history": []}


def validate_state(state):
    if not isinstance(state, dict) or state.get("version") != 1:
        raise ValueError("Unsupported IndexNow state")
    validate_manifest(state["deployed"])
    validate_manifest(state["accepted"])
    if not isinstance(state["removed"], list) or any(
        not isinstance(url, str) or not ROUTE.fullmatch(url) for url in state["removed"]
    ):
        raise ValueError("Invalid pending removals")
    if not isinstance(state["retry_after"], (int, float)) or not isinstance(state["history"], list):
        raise ValueError("Invalid IndexNow retry metadata")
    return state


def register_deployment(state, current):
    validate_manifest(current)
    if not current:
        raise ValueError("Refusing an empty deployment manifest")
    retired = set(state["removed"]) | (state["deployed"].keys() - current.keys())
    retired |= state["accepted"].keys() - current.keys()
    state["removed"] = sorted(retired - current.keys())
    state["deployed"] = current


def candidates(state):
    current = state["deployed"]
    accepted = state["accepted"]
    return sorted(
        {url for url, digest in current.items() if accepted.get(url) != digest}
        | set(state["removed"])
    )


def mark_accepted(state, urls):
    for url in urls:
        if url in state["deployed"]:
            state["accepted"][url] = state["deployed"][url]
        else:
            state["accepted"].pop(url, None)
            state["removed"] = [item for item in state["removed"] if item != url]


def verify_site(current, fetch=http):
    code, _, body = fetch(KEY_URL)
    if code != 200 or body.decode("utf-8").strip() != KEY:
        raise ValueError("Public IndexNow verification key not accessible or incorrect")
    code, _, body = fetch(ORIGIN + "/sitemap.xml")
    if code != 200:
        raise ValueError(f"Public sitemap returned HTTP {code}")
    root = ET.fromstring(body)
    urls = [entry.findtext(NS + "loc") for entry in root.findall(NS + "url")]
    if root.tag != NS + "urlset" or len(urls) != len(set(urls)) or set(urls) != current.keys():
        raise ValueError("Public sitemap does not match the deployed manifest")


def verify_url(url, current, fetch=http):
    try:
        code, headers, body = fetch(url)
        if url not in current:
            if code in (404, 410):
                return True, f"HTTP {code}"
            if code in (301, 308) and headers.get("Location"):
                if urljoin(url, headers["Location"]) != url:
                    return True, f"HTTP {code}"
            return False, f"retired URL still not confirmed removed or redirected (HTTP {code})"
        if code != 200:
            return False, f"HTTP {code}"
        if re.search(r"\b(?:noindex|none)\b", headers.get("X-Robots-Tag", ""), re.I):
            return False, "X-Robots-Tag blocks indexing"
        if "text/html" not in headers.get("Content-Type", "").lower():
            return False, "not HTML"
        if fingerprint(body.decode("utf-8"), url) != current[url]:
            return False, "live content differs from the deployed fingerprint"
        return True, "verified"
    except Exception as error:
        return False, type(error).__name__


def retry_deadline(headers, now):
    value = headers.get("Retry-After", "")
    delay = 600
    try:
        delay = max(delay, int(value))
    except ValueError:
        try:
            delay = max(delay, parsedate_to_datetime(value).timestamp() - now)
        except (ValueError, TypeError, OverflowError):
            pass
    return now + delay


def record(state, status, urls, run):
    state["history"] = (state["history"] + [{
        "time": datetime.now(timezone.utc).isoformat(), "run": run,
        "status": status, "urls": urls,
    }])[-30:]


def report(text):
    print(text, flush=True)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as file:
            file.write(text + "\n\n")


def execute(state, save, current=None, fetch=http, now=time.time, run="local"):
    if current is not None:
        register_deployment(state, current)
        save(state)
    if not state["deployed"]:
        raise ValueError("No successfully deployed IndexNow manifest; deploy first")
    pending = candidates(state)
    if not pending:
        report("IndexNow: no new, changed or retired URLs to submit.")
        return True
    if now() < state["retry_after"]:
        report(f"IndexNow: {len(pending)} URL(s) pending; API retry cooldown until "
               f"{datetime.fromtimestamp(state['retry_after'], timezone.utc).isoformat()}.")
        return False
    verify_site(state["deployed"], fetch)
    eligible = []
    with ThreadPoolExecutor(max_workers=6) as executor:
        results = executor.map(lambda url: verify_url(url, state["deployed"], fetch), pending)
        for url, (ok, reason) in zip(pending, results):
            print(f"{'READY' if ok else 'DEFER'} {url} — {reason}", flush=True)
            if ok:
                eligible.append(url)
    report(f"IndexNow: {len(pending)} candidate(s), {len(eligible)} verified, "
           f"{len(pending) - len(eligible)} deferred.")
    for start in range(0, len(eligible), BATCH):
        urls = eligible[start:start + BATCH]
        payload = {"host": "www.israel-taxi.com", "key": KEY,
                   "keyLocation": KEY_URL, "urlList": urls}
        # Persist cooldown before the external POST. A runner crash after the
        # request must not immediately repeat an ambiguously accepted batch.
        state["retry_after"] = now() + 600
        save(state)
        try:
            code, headers, _ = fetch(ENDPOINT, payload)
        except (OSError, ValueError) as error:
            record(state, type(error).__name__, urls, run)
            save(state)
            report("IndexNow: network failure; batch retained for retry.")
            return False
        record(state, code, urls, run)
        if code in (200, 202):
            mark_accepted(state, urls)
            state["retry_after"] = 0
            save(state)
            report(f"IndexNow: HTTP {code}, {len(urls)} URL(s) received"
                   + (" (key validation pending)." if code == 202 else "."))
            for url in urls:
                print(f"SUBMITTED {url}", flush=True)
        else:
            state["retry_after"] = retry_deadline(headers, now())
            save(state)
            report(f"IndexNow: HTTP {code}; batch retained for retry.")
            return False
    remaining = len(candidates(state))
    report(f"IndexNow: {remaining} URL(s) remain pending.")
    return remaining == 0


# The remote store is separate from public_html and deployment-backups.
# The existing workflow concurrency group serializes writes and deployments.
REMOTE_STORE = """
import json, os, pathlib, stat, sys, tempfile
root = pathlib.Path(sys.argv[1]).parent / "indexnow-state"
if root.is_symlink():
    raise RuntimeError("State directory must not be a symlink")
os.umask(0o077)
root.mkdir(mode=0o700, exist_ok=True)
if not root.is_dir() or stat.S_IMODE(root.stat().st_mode) & 0o077:
    raise RuntimeError("State directory is not private")
target = root / "state.json"
if target.is_symlink():
    raise RuntimeError("State file must not be a symlink")
if sys.argv[2] == "read":
    if target.exists():
        if not target.is_file() or stat.S_IMODE(target.stat().st_mode) & 0o077:
            raise RuntimeError("State file is not private")
        sys.stdout.write(target.read_text(encoding="utf-8"))
    else:
        print("null")
elif sys.argv[2] == "write":
    data = json.load(sys.stdin)
    fd, temporary = tempfile.mkstemp(dir=root, prefix=".state-")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            json.dump(data, file, sort_keys=True)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, target)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)
else:
    raise RuntimeError("Invalid state operation")
"""


class RemoteStore:
    def __init__(self):
        path = os.environ["HOSTINGER_REMOTE_PATH"].rstrip("/")
        host = os.environ["HOSTINGER_SSH_HOST"]
        user = os.environ["HOSTINGER_SSH_USER"]
        port = os.environ["HOSTINGER_SSH_PORT"]
        if not re.fullmatch(r"/home/[A-Za-z0-9_-]+/domains/[A-Za-z0-9.-]+/public_html", path):
            raise ValueError("Invalid Hostinger webroot")
        if not re.fullmatch(r"[A-Za-z0-9.:-]+", host) or not re.fullmatch(r"[A-Za-z0-9_-]+", user):
            raise ValueError("Invalid SSH destination")
        if not port.isdigit() or not 1 <= int(port) <= 65535:
            raise ValueError("Invalid SSH port")
        home = Path.home() / ".ssh"
        self.command = ["ssh", "-p", port, "-i", str(home / "hostinger_deploy"),
                        "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes",
                        "-o", f"UserKnownHostsFile={home / 'known_hosts'}",
                        "-o", "ConnectTimeout=15", f"{user}@{host}"]
        self.path = path

    def call(self, operation, data=None):
        remote = shlex.join(["python3", "-c", REMOTE_STORE, self.path, operation])
        return subprocess.run(self.command + [remote], input=data, text=True,
                              capture_output=True, check=True, timeout=30).stdout

    def load(self):
        value = json.loads(self.call("read"))
        return initial_state() if value is None else validate_state(value)

    def save(self, state):
        self.call("write", json.dumps(state))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=".output/public")
    parser.add_argument("--retry-only", action="store_true")
    args = parser.parse_args()
    if (os.environ.get("VITE_CANONICAL_ORIGIN") != ORIGIN
        or os.environ.get("VITE_INDEXABLE") != "true"
        or os.environ.get("DRY_RUN") != "false"
        or os.environ.get("HOSTINGER_PRODUCTION_DEPLOY_APPROVED") != "true"
        or os.environ.get("HOSTINGER_CUTOVER_FREEZE") == "true"):
        raise ValueError("IndexNow requires an approved, indexable production deployment")
    store = RemoteStore()
    state = store.load()
    current = None if args.retry_only else build_manifest(args.root)
    run = os.environ.get("GITHUB_RUN_ID", "local") + "-" + os.environ.get("GITHUB_RUN_ATTEMPT", "1")
    if not execute(state, store.save, current, run=run):
        raise SystemExit(1)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        report(f"IndexNow: {type(error).__name__}: {error}")
        raise SystemExit(1)
