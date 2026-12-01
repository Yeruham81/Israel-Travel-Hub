#!/usr/bin/env python3
"""Serve the static export over loopback TLS only; no requests to external servers."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import ssl
from pathlib import Path
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(Path(".output/public").resolve()),**kwargs)
    def end_headers(self):
        self.send_header("X-Stage5d1-Local","true")
        super().end_headers()
server=ThreadingHTTPServer(("127.0.0.1",8443),Handler)
ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain("/tmp/stage5d1-cert.pem","/tmp/stage5d1-key.pem")
server.socket=ctx.wrap_socket(server.socket,server_side=True)
server.serve_forever()
