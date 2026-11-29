#!/usr/bin/env python3
"""Loopback HTTPS, deterministic gzip for textual assets; never contacts production."""
import gzip
import mimetypes
import ssl
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(".output/public").resolve()

@lru_cache(maxsize=128)
def compressed(path):
    return gzip.compress(Path(path).read_bytes(), compresslevel=6, mtime=0)

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def do_HEAD(self):
        self.respond(False)
    def do_GET(self):
        self.respond(True)
    def respond(self, body):
        root = ROOT
        request_path = unquote(urlsplit(self.path).path)
        # Serve the same committed Bank of Israel snapshot in every policy.
        # The production PHP API is not available in the static lab server.
        if request_path.rstrip("/") == "/api/exchange-rates":
            request_path = "/data/boi-exchange-rates.json"
        path = (root / request_path.lstrip("/")).resolve()
        if not path.is_relative_to(root):
            self.send_error(404)
            return
        if path.is_dir():
            path = path / "index.html"
        policy = Path("/tmp/mobile-hero-fidelity-active").read_text().strip()
        assert policy in ("baseline", "webp", "avif")
        if policy != "baseline" and request_path.startswith("/assets/hero-jerusalem-psi-mobile-") and request_path.endswith(".webp"):
            # Lab-only byte substitution at the same URL; send the real codec MIME type.
            path = Path("mobile-hero-fidelity-report") / ("best." + policy)
        if not path.is_file():
            self.send_error(404)
            return
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if path.suffix == ".avif":
            mime = "image/avif"
        if path.suffix in (".js", ".mjs"):
            mime = "text/javascript"
        compress = ("gzip" in self.headers.get("Accept-Encoding", "") and
                    (mime.startswith("text/") or path.suffix in (".js", ".mjs", ".json", ".xml", ".svg")))
        data = compressed(str(path)) if compress else path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Homepage-Lab", "local")
        self.send_header("X-Hero-Policy", policy)
        self.send_header("Vary", "Accept-Encoding")
        if compress:
            self.send_header("Content-Encoding", "gzip")
        self.end_headers()
        if body:
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError, ssl.SSLError):
                pass
    def log_message(self, fmt, *args):
        print(fmt % args, flush=True)

ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain("/tmp/homepage-lcp-cert.pem", "/tmp/homepage-lcp-key.pem")

class LocalTLSServer(ThreadingHTTPServer):
    # Do not handshake on the accept thread: speculative Chrome connections
    # must not stall stylesheet/script requests from other connections.
    request_queue_size = 64
    daemon_threads = True

    def process_request_thread(self, request, client_address):
        wrapped = None
        try:
            request.settimeout(15)
            wrapped = ctx.wrap_socket(request, server_side=True)
            wrapped.settimeout(45)
            self.finish_request(wrapped, client_address)
        except (TimeoutError, OSError) as exc:
            print("LOCAL_CONNECTION_CLOSED", type(exc).__name__, str(exc), flush=True)
        except Exception:
            self.handle_error(wrapped or request, client_address)
        finally:
            self.shutdown_request(wrapped or request)

LocalTLSServer(("127.0.0.1", 8443), Handler).serve_forever()
