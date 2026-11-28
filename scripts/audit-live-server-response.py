#!/usr/bin/env python3
"""Read-only, sequential HTTP diagnostics for the public production website."""
import argparse
import csv
import json
import re
import statistics
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit

ORIGIN = "https://www.israel-taxi.com"
SITEMAP = ORIGIN + "/sitemap.xml"
TARGETS = (
    "/attractions/magdala/",
    "/attractions/mount-precipice/",
    "/attractions/mount-of-beatitudes/",
    "/attractions/old-city-jerusalem/",
    "/attractions/masada/",
)
CONTROLS = ("/", "/attractions/caesarea/", "/attractions/jaffa/")
AGENTS = {
    "browser": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "oai-searchbot": "OAI-SearchBot/1.0; +https://openai.com/searchbot",
    "gptbot": "GPTBot/1.2; +https://openai.com/gptbot",
    "claudebot": "ClaudeBot/1.0; +https://www.anthropic.com/claudebot",
}
HEADER_FIELDS = (
    "cache-control", "age", "vary", "etag", "last-modified", "server",
    "content-encoding", "content-type", "content-length", "server-timing",
    "x-litespeed-cache", "x-qc-cache", "x-qc-pop", "x-cache",
    "cf-cache-status", "via", "location",
)
FIELDS = (
    "path", "phase", "round", "agent", "requested_encoding", "http_status",
    "curl_exit", "dns_ms", "connect_ms", "tls_ms", "pretransfer_ms", "ttfb_ms",
    "post_connect_wait_ms", "total_ms", "wire_body_bytes", "decoded_body_bytes",
    "remote_ip", "http_version", *HEADER_FIELDS, "error",
)


def parse_sitemap(data):
    root = ET.fromstring(data)
    if root.tag.split("}")[-1] != "urlset":
        raise ValueError("Expected a sitemap URL set")
    paths = []
    for item in root.findall("{*}url/{*}loc"):
        url = urlsplit((item.text or "").strip())
        if (url.scheme, url.netloc) != ("https", "www.israel-taxi.com"):
            raise ValueError("Unexpected sitemap origin")
        path = url.path
        if not re.fullmatch(r"/(?:[a-zA-Z0-9_-]+/)*", path) or url.query or url.fragment:
            raise ValueError("Unexpected sitemap path: " + path)
        if path not in paths:
            paths.append(path)
    if not paths or len(paths) > 200:
        raise ValueError("Unexpected sitemap page count")
    if not set(TARGETS + CONTROLS).issubset(paths):
        raise ValueError("Missing target or control paths in sitemap")
    return paths


def parse_headers(raw):
    # Use final response block, not proxy CONNECT or informational responses.
    result = {}
    for block in re.split(r"\r?\n\r?\n", raw):
        lines = block.splitlines()
        if not lines or not lines[0].startswith("HTTP/"):
            continue
        result = {}
        for line in lines[1:]:
            if ":" in line:
                name, value = line.split(":", 1)
                name = name.lower()
                value = value.strip()
                result[name] = result[name] + ", " + value if name in result else value
    return result


def millis(metrics, key):
    value = metrics.get(key)
    return round(value * 1000, 1) if isinstance(value, (int, float)) else None


def probe(path, agent, phase, round_no=1, encoding="auto", body_needed=False):
    with tempfile.TemporaryDirectory() as tmp:
        body = Path(tmp) / "body"
        headers = Path(tmp) / "headers"
        args = [
            "curl", "--silent", "--show-error", "--compressed", "--proto", "=https",
            "--connect-timeout", "5", "--max-time", "12", "--max-filesize", "8388608",
            "--user-agent", AGENTS[agent], "--dump-header", str(headers),
            "--output", str(body), "--write-out", "%{json}",
        ]
        if encoding != "auto":
            args += ["--header", "Accept-Encoding: " + encoding]
        # No redirects, cache busting, cookies, retries, authentication or writes.
        process = subprocess.run(
            args + [ORIGIN + path], capture_output=True, text=True, check=False, timeout=16
        )
        try:
            metrics = json.loads(process.stdout)
        except json.JSONDecodeError:
            metrics = {}
        received = body.stat().st_size if body.exists() else 0
        data = body.read_bytes() if body_needed and body.exists() else b""
        parsed = parse_headers(headers.read_text(errors="replace")) if headers.exists() else {}
        start = millis(metrics, "time_starttransfer")
        pre = millis(metrics, "time_pretransfer")
        row = {
            "path": path, "phase": phase, "round": round_no, "agent": agent,
            "requested_encoding": encoding, "http_status": metrics.get("http_code", 0),
            "curl_exit": process.returncode, "dns_ms": millis(metrics, "time_namelookup"),
            "connect_ms": millis(metrics, "time_connect"), "tls_ms": millis(metrics, "time_appconnect"),
            "pretransfer_ms": pre, "ttfb_ms": start,
            "post_connect_wait_ms": round(max(0, start - pre), 1) if start and pre is not None else None,
            "total_ms": millis(metrics, "time_total"), "wire_body_bytes": metrics.get("size_download"),
            "decoded_body_bytes": received, "remote_ip": metrics.get("remote_ip", ""),
            "http_version": metrics.get("http_version", ""),
            "error": process.stderr.strip()[:250],
            **{key: parsed.get(key, "") for key in HEADER_FIELDS},
        }
        return row, data


def ok(row):
    return (
        row["curl_exit"] == 0 and row["http_status"] == 200
        and "text/html" in row["content-type"].lower()
        and row["ttfb_ms"] is not None and row["ttfb_ms"] > 0
    )


def cache_label(row):
    return " / ".join(
        key + "=" + row[key] for key in
        ("x-qc-cache", "x-litespeed-cache", "cf-cache-status", "x-cache", "age", "x-qc-pop")
        if row.get(key)
    ) or "not exposed"


def md(value):
    return str(value).replace("|", "/").replace("\n", " ").replace("\r", " ")


def stats(rows):
    values = sorted(row["ttfb_ms"] for row in rows if ok(row))
    if not values:
        return "no successful samples"
    p95 = values[max(0, (95 * len(values) + 99) // 100 - 1)]
    return (
        f"n={len(values)}, median={statistics.median(values):.1f} ms, "
        f"p95={p95:.1f} ms, max={values[-1]:.1f} ms, "
        f">800 ms={sum(v > 800 for v in values)}, >=2000 ms={sum(v >= 2000 for v in values)}"
    )


def report(paths, rows, folder):
    with (folder / "samples.csv").open("w", newline="", encoding="utf-8") as out:
        writer = csv.DictWriter(out, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    (folder / "samples.json").write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")
    baseline = [r for r in rows if r["phase"] == "baseline"]
    lines = [
        "# Live Server Response Audit",
        "",
        f"Sitemap pages: {len(paths)}; baseline requests: {len(baseline)}; total page requests: {len(rows)}.",
        f"UTC measurement end: {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}.",
        "One GitHub-hosted runner; sequential GETs with fresh curl connections and normal cache policy.",
        "Bot labels are simulated User-Agent strings, not verified crawler IPs or actual Ahrefs requests.",
        "TTFB includes DNS, TCP and TLS; post-connect wait is an approximation, not pure origin processing.",
        "Wire body bytes exclude HTTP headers; decoded body bytes are after curl decompression.",
        "Cache status is reported only when exposed; repeats do not prove a cold or warm cache.",
        "",
        "## Baseline",
    ]
    for agent in ("browser", "oai-searchbot"):
        group = [r for r in baseline if r["agent"] == agent]
        lines.append(f"- {agent}: {stats(group)}; unsuccessful/non-HTML: {sum(not ok(r) for r in group)}")
    lines += ["", "## Target and control repeat measurements",
              "", "| Page | Agent | TTFB samples (ms) | HTTP codes | Cache headers |",
              "|---|---|---|---|---|"]
    for path in TARGETS + CONTROLS:
        for agent in AGENTS:
            group = [r for r in rows if r["path"] == path and r["agent"] == agent and r["phase"] != "encoding"]
            if group:
                times = ", ".join(str(r["ttfb_ms"]) if ok(r) else "error" for r in group)
                codes = ", ".join(str(r["http_status"]) for r in group)
                caches = "; ".join(cache_label(r) for r in group)
                lines.append(f"| {path} | {agent} | {times} | {codes} | {md(caches)} |")
    lines += ["", "## Slowest successful baseline requests (top 20)",
              "", "| Page | Agent | TTFB ms | Post-connect wait ms | HTML bytes | Encoding | Cache |",
              "|---|---|---:|---:|---:|---|---|"]
    for r in sorted((r for r in baseline if ok(r)), key=lambda r: r["ttfb_ms"], reverse=True)[:20]:
        lines.append(
            f"| {r['path']} | {r['agent']} | {r['ttfb_ms']} | {r['post_connect_wait_ms']} | "
            f"{r['decoded_body_bytes']} | {md(r['content-encoding']) or 'identity'} | {md(cache_label(r))} |"
        )
    lines += ["", "## Largest decoded HTML documents (browser baseline, top 15)",
              "", "| Page | HTML bytes | Wire bytes | Encoding |",
              "|---|---:|---:|---|"]
    for r in sorted((r for r in baseline if r["agent"] == "browser" and ok(r)),
                    key=lambda r: r["decoded_body_bytes"], reverse=True)[:15]:
        lines.append(f"| {r['path']} | {r['decoded_body_bytes']} | {r['wire_body_bytes']} | {md(r['content-encoding']) or 'identity'} |")
    lines += ["", "## Compression negotiation (target pages)",
              "", "| Page | Requested | HTTP | Returned | Wire bytes | Decoded bytes |",
              "|---|---|---:|---|---:|---:|"]
    for r in rows:
        if r["phase"] == "encoding":
            lines.append(f"| {r['path']} | {r['requested_encoding']} | {r['http_status']} | {md(r['content-encoding']) or 'identity'} | {r['wire_body_bytes']} | {r['decoded_body_bytes']} |")
    lines += ["", "## Unsuccessful or non-HTML requests"]
    errors = [r for r in rows if not ok(r)]
    if errors:
        for r in errors:
            lines.append(f"- {r['path']} {r['phase']} {r['agent']}: HTTP {r['http_status']}, curl {r['curl_exit']}, {md(r['error'])}")
    else:
        lines.append("None.")
    lines += ["", "Full per-request headers and timing details: samples.csv and samples.json."]
    summary = "\n".join(lines) + "\n"
    (folder / "report.md").write_text(summary, encoding="utf-8")
    print(summary, flush=True)


def self_test():
    urls = "".join(f"<url><loc>{ORIGIN}{p}</loc></url>" for p in TARGETS + CONTROLS)
    fixture = f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>'
    assert parse_sitemap(fixture.encode()) == list(TARGETS + CONTROLS)
    try:
        parse_sitemap(fixture.replace(ORIGIN, "https://example.com").encode())
    except ValueError:
        pass
    else:
        raise AssertionError("Foreign origin accepted")
    assert parse_headers("HTTP/1.1 100 Continue\r\n\r\nHTTP/2 200\r\nAge: 5\r\nVary: Accept-Encoding\r\nVary: User-Agent\r\n\r\n") == {
        "age": "5", "vary": "Accept-Encoding, User-Agent",
    }
    sample = dict.fromkeys(FIELDS, "")
    sample.update(path=TARGETS[0], phase="baseline", agent="browser", http_status=200,
                  curl_exit=0, ttfb_ms=120.0, decoded_body_bytes=200, wire_body_bytes=100,
                  **{"content-type": "text/html", "content-encoding": "gzip"})
    assert ok(sample) and "median=120.0" in stats([sample])
    with tempfile.TemporaryDirectory() as folder:
        report([TARGETS[0]], [sample], Path(folder))
        assert (Path(folder) / "samples.csv").exists()
    print("Offline diagnostic self-test passed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--output", default="live-response-report")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    folder = Path(args.output)
    folder.mkdir(parents=True, exist_ok=True)
    sitemap, data = probe("/sitemap.xml", "browser", "sitemap", body_needed=True)
    if sitemap["curl_exit"] or sitemap["http_status"] != 200:
        raise RuntimeError(f"Sitemap fetch failed: HTTP {sitemap['http_status']}, curl {sitemap['curl_exit']}")
    paths = parse_sitemap(data)
    (folder / "sitemap.json").write_text(json.dumps(sitemap, indent=2) + "\n", encoding="utf-8")
    rows = []

    def record(path, agent, phase, round_no=1, encoding="auto"):
        row, _ = probe(path, agent, phase, round_no, encoding)
        rows.append(row)
        print(f"{phase} {round_no} {agent} {path} HTTP={row['http_status']} "
              f"TTFB={row['ttfb_ms']} ms cache={cache_label(row)}", flush=True)
        time.sleep(0.30)

    for index, path in enumerate(paths):
        # Alternate who goes first to limit systematic cache-warming bias.
        agents = ("browser", "oai-searchbot") if index % 2 == 0 else ("oai-searchbot", "browser")
        for agent in agents:
            record(path, agent, "baseline")
    for round_no in (2, 3):
        for index, path in enumerate(TARGETS + CONTROLS):
            agents = ("browser", "oai-searchbot") if (round_no + index) % 2 == 0 else ("oai-searchbot", "browser")
            for agent in agents:
                record(path, agent, "repeat", round_no)
    for path in TARGETS:
        for agent in ("gptbot", "claudebot"):
            record(path, agent, "additional-agent")
    curl_version = subprocess.check_output(["curl", "--version"], text=True)
    (folder / "curl-version.txt").write_text(curl_version, encoding="utf-8")
    encodings = ["identity", "gzip"]
    if "brotli" in curl_version.lower():
        encodings.append("br")
    for path in TARGETS:
        for encoding in encodings:
            record(path, "browser", "encoding", encoding=encoding)
    report(paths, rows, folder)


if __name__ == "__main__":
    main()
