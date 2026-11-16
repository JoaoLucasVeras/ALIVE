"""Browser interface for the settlement sandbox. Run: python -m alive.settlement_web

Starts a small server on this computer only (127.0.0.1) and opens the page in
your browser. Uses only the Python standard library. The engine is unchanged;
all rules are applied by alive.settlement_session.Session.
"""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading
from urllib.parse import parse_qs, urlparse
import webbrowser
from .settlement_learning import DEFAULT_POLICY
from .settlement_session import Session

PAGE = Path(__file__).with_name('web')/'index.html'
LOCAL = ('127.0.0.1', 'localhost')


class Handler(BaseHTTPRequestHandler):
    session = None
    lock = threading.Lock()

    def log_message(self, *args):
        pass

    def local(self):
        """Only this computer's own browser tab may talk to the server."""
        host = urlparse('//'+self.headers.get('Host', '')).hostname
        origin = self.headers.get('Origin')
        return host in LOCAL and (origin is None or urlparse(origin).hostname in LOCAL)

    def reply(self, code, body, kind='application/json'):
        data = body if isinstance(body, bytes) else json.dumps(body).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', kind+'; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlparse(self.path)
        if not self.local():
            return self.reply(403, dict(error='local use only'))
        if url.path in ('/', '/index.html'):
            return self.reply(200, PAGE.read_bytes(), 'text/html')
        query = parse_qs(url.query)
        with self.lock:
            if url.path == '/api/state':
                run = query.get('run', [''])[0]
                return self.reply(200, self.session.payload(query.get('since', ['0'])[0], int(run) if run.isdigit() else None))
            if url.path == '/api/saves':
                return self.reply(200, dict(saves=self.session.saves()))
        self.reply(404, dict(error='not found'))

    def do_POST(self):
        if not self.local():
            return self.reply(403, dict(error='local use only'))
        try:
            data = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        except ValueError:
            return self.reply(400, dict(error='invalid request'))
        s, path, note = self.session, urlparse(self.path).path, None
        with self.lock:
            try:
                if path == '/api/step':
                    s.step(data.get('n', 1))
                elif path == '/api/control':
                    s.set_controller(data.get('community'), data.get('mode'))
                elif path == '/api/assign':
                    s.assign(data.get('community'), data.get('action'))
                elif path == '/api/consent':
                    s.consent(int(data['community']), bool(data.get('accepts')))
                elif path == '/api/drought':
                    s.drought(bool(data.get('scheduled')))
                elif path == '/api/restart':
                    s.restart(bool(data.get('next_seed')), data.get('scenario'))
                elif path == '/api/save':
                    note = s.save()
                elif path == '/api/load':
                    s.load_saved(data.get('name'))
                else:
                    return self.reply(404, dict(error='not found'))
            except (ValueError, KeyError, TypeError, IndexError, OSError) as error:
                return self.reply(400, dict(error=str(error) or 'That did not work.'))
            payload = s.payload(data.get('since'), data.get('run'))
        if note:
            payload['note'] = note
        self.reply(200, payload)


def serve(session, port=8765):
    """Bind to this computer only; try a few ports if the first is taken."""
    handler = type('SessionHandler', (Handler,), dict(session=session, lock=threading.Lock()))
    # Without this, Windows lets a second copy share the port and requests go to either one.
    server = type('LocalServer', (ThreadingHTTPServer,), dict(allow_reuse_address=False, daemon_threads=True))
    for candidate in ([port] if port == 0 else range(port, port+10)):
        try:
            return server(('127.0.0.1', candidate), handler)
        except OSError:
            continue
    raise OSError(f'no free port between {port} and {port+9}')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--seed', type=int, default=42)
    p.add_argument('--scenario', choices=['stable', 'scarcity'], default='stable')
    p.add_argument('--policy', default=str(DEFAULT_POLICY))
    p.add_argument('--load')
    p.add_argument('--port', type=int, default=8765)
    p.add_argument('--no-browser', action='store_true')
    args = p.parse_args()
    server = serve(Session(args.seed, args.scenario, args.policy, args.load), args.port)
    url = f'http://127.0.0.1:{server.server_address[1]}/'
    print(f'ALIVE is running at {url}\nKeep this window open. Press Ctrl+C here to stop.')
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
