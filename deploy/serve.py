"""Serve only the standalone lesson over the local IPv4 subnet."""
import ipaddress
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

interface = ipaddress.IPv4Interface(sys.argv[1])
content = Path(__file__).with_name("index.html").read_bytes()


class Site(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def do_HEAD(self):
        if ipaddress.ip_address(self.client_address[0]) not in interface.network:
            self.send_error(403)
            return
        if urlsplit(self.path).path not in ("/", "/index.html"):
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(content)

    do_GET = do_HEAD


ThreadingHTTPServer((str(interface.ip), int(sys.argv[2])), Site).serve_forever()
