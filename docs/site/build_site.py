"""Build the public project site: landing page, handbook and a replay demo.

Usage: python docs/site/build_site.py OUTPUT_DIR

The demo is the real browser interface (src/alive/web/index.html) with its
server replaced by a recording of one real engine run, so it works on static
hosting. Visitors can play, pause and look back, but cannot change the run.
Standard library only.
"""
import json
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/'src'))
from alive.settlement_session import Session  # noqa: E402

SHIM = '''<script>
/* Static hosting has no engine. This replays one recorded run through the same requests the page normally makes. */
const REC = __REC__;
(() => {
  let H = 0, RUN = 1;
  const last = REC.frames.length - 1;
  const reply = (code, data) => Promise.resolve({ok: code < 400, status: code, json: async () => data});
  const state = since => ({run: RUN, from: since, frames: REC.frames.slice(since, H + 1), events: REC.events.slice(0, REC.lives[H].ne), static: REC.static, live: REC.lives[H]});
  window.fetch = (url, options) => {
    const path = String(url).split('?')[0], body = options && options.body ? JSON.parse(options.body) : {};
    const since = body.run === RUN ? Math.max(0, Math.min(body.since || 0, H + 1)) : 0;
    if (path === '/api/state') return reply(200, state(0));
    if (path === '/api/saves') return reply(200, {saves: []});
    if (path === '/api/step') { H = Math.min(last, H + Math.max(1, body.n || 1)); return reply(200, state(since)); }
    if (path === '/api/restart' && !body.next_seed && !body.scenario) { H = 0; RUN++; return reply(200, state(0)); }
    return reply(400, {error: 'This online demo replays a recorded run, so it cannot be changed. Run ALIVE on your own computer to take control.'});
  };
})();
</script>
'''


def record():
    """One deterministic run: Rules AI throughout, a scheduled drought, and a spell of human control."""
    session, lives = Session(policy=None), []

    def human(turn):
        if turn == 40:
            session.drought(scheduled=True)
        elif turn == 70:
            session.set_controller(2, 'manual')
            session.assign(2, 'food')
        elif turn == 110:
            session.set_controller(2, 'rules')

    while True:
        human(session.world.turn)
        payload = session.payload()
        lives.append(dict(payload['live'], ne=len(payload['events'])))
        if session.world.done:
            return dict(static=payload['static'], frames=payload['frames'], events=payload['events'], lives=lives)
        session.step(1)


def build(out):
    out = Path(out)
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(ROOT/'docs'/'handbook'/'dist', out/'handbook')
    shutil.copy(Path(__file__).with_name('index.html'), out/'index.html')
    page = (ROOT/'src'/'alive'/'web'/'index.html').read_text(encoding='utf-8')
    marker, note = '<script>\nconst RES', '  <span class="grow"></span>'
    assert page.count(marker) == 1 and page.count(note) == 1
    recording = json.dumps(record(), separators=(',', ':')).replace('</', '<\\/')
    page = page.replace('<title>ALIVE</title>', '<title>ALIVE replay demo</title>')
    page = page.replace(note, '  <a href="../" style="color:var(--muted);font-size:12.5px">Recorded demo · about ALIVE</a>\n'+note)
    page = page.replace(marker, SHIM.replace('__REC__', recording)+marker)
    (out/'demo').mkdir()
    (out/'demo'/'index.html').write_text(page, encoding='utf-8')
    (out/'.nojekyll').write_text('', encoding='utf-8')
    print(f'site built in {out}: demo {len(page)//1024} KB')


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else '_site')
