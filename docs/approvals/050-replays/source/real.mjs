// Records the real game in a browser, its world in a thread of its own, and checks the file in Node.js with the replay checker.
// node docs/approvals/050-replays/source/real.mjs
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), root = fileURLToPath(new URL('../../../../game', import.meta.url)), port = 5199;
const server = spawn(process.execPath, ['../../node_modules/vite/bin/vite.js', '--port', String(port), '--strictPort'], { cwd: join(root, 'apps/client'), stdio: ['ignore', 'pipe', 'inherit'] });
try {
  await new Promise((ready) => server.stdout.on('data', (text) => { if (String(text).includes('Local')) ready(); }));
  const browser = await chromium.launch(), p = await browser.newPage(); p.on('pageerror', (e) => { throw e; }); await p.goto(`http://localhost:${port}/gallery.html`);
  const [bytes, ticks] = await p.evaluate(async () => {
    const { WorkerSession } = await import('/src/session/worker-session.ts'), session = await WorkerSession.start({ seed: 50, civilisations: 1, size: 'medium', openings: [{ name: 'Ashvale' }] }, { speed: 2 });
    const wait = (ms) => new Promise((next) => setTimeout(next, ms));
    for (const command of [{ type: 'SetFocus', area: 'trade', level: 'high' }, { type: 'SetWayOfLife', area: 'food', choice: 0 }, { type: 'SetSpeed', speed: 0 }, { type: 'SetFocus', area: 'culture', level: 'low' }, { type: 'SetSpeed', speed: 2 }, { type: 'SetFocus', area: 'trade', level: 'normal' }]) { await wait(900); session.send(command); }
    await wait(1500); const file = await session.recording(); return [[...file], session.getState().tick];
  });
  await browser.close(); const file = join(mkdtempSync(join(tmpdir(), 'real-')), 'browser.alive-recording'); writeFileSync(file, new Uint8Array(bytes));
  const said = execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'tools/replay.ts', file], { cwd: root }).toString();
  console.log(said); assert.ok(ticks > 60); assert.match(said, /4 commands[^]*The replay is the same as the game/);
} finally { server.kill(); }
