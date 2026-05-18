from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


def main():
    server_address = ("127.0.0.1", 5174)
    with ThreadingHTTPServer(server_address, NoCacheHandler) as httpd:
        host, port = httpd.server_address
        print(f"Serving HTTP on {host} port {port} (http://{host}:{port}/) ...")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nDevelopment server stopped.")


if __name__ == "__main__":
    main()
