#!/usr/bin/env python3
"""Loopback HTTPS, deterministic gzip for textual assets; never contacts production."""
import gzip
import mimetypes
import ssl
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

BASE = Path("/tmp/stage5d1-fixed-builds")
POLICIES = {"lazy", "eager", "high", "three"}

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
        policy = (BASE / "active").read_text().strip()
        assert policy in POLICIES
        root = (BASE / policy).resolve()
        path = (root / unquote(urlsplit(self.path).path).lstrip("/")).resolve()
        if not path.is_relative_to(root):
            self.send_error(404)
            return
        if path.is_dir():
            path = path / "index.html"
        if not path.is_file():
            self.send_error(404)
            return
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if path.suffix in (".js", ".mjs"):
            mime = "text/javascript"
        compress = ("gzip" in self.headers.get("Accept-Encoding", "") and
                    (mime.startswith("text/") or path.suffix in (".js", ".mjs", ".json", ".xml", ".svg")))
        data = compressed(str(path)) if compress else path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Stage5d1-Fixed", policy)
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

server = ThreadingHTTPServer(("127.0.0.1", 8443), Handler)
server.request_queue_size = 64
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain("/tmp/stage5d1-fixed-cert.pem", "/tmp/stage5d1-fixed-key.pem")
server.socket = ctx.wrap_socket(server.socket, server_side=True)
server.serve_forever()
