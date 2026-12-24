// Tries the game's own thread, unchanged, in a browser: first as `npm run dev` serves it, then as `npm run build` makes it.
//   node docs/approvals/033-world-thread/source/real.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, createServer, preview } from '../../../../game/node_modules/vite/dist/node/index.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = mkdtempSync(fileURLToPath(new URL('../../../../game/apps/client/real-', import.meta.url)));
const browser = await chromium.launch(), base = { root, logLevel: 'error', configFile: false };
try {
  writeFileSync(join(root, 'index.html'), '<!DOCTYPE html><title>test</title><script type="module" src="./main.ts"></script>');
  writeFileSync(join(root, 'main.ts'), `import { WorkerSession } from '../src/session/worker-session.ts';\nimport { SaveError } from '@alive/sim';\nObject.assign(globalThis, { WorkerSession, SaveError });\n`);
  const dev = await (await createServer({ ...base, server: { port: 4181 } })).listen(); await tryAt('npm run dev', 'http://localhost:4181/'); await dev.close();
  await build(base); const built = await preview({ ...base, preview: { port: 4182 } }); await tryAt('npm run build', 'http://localhost:4182/'); await built.close();
} finally { await browser.close(); rmSync(root, { recursive: true }); }

async function tryAt(name, url) {
  const p = await browser.newPage(); p.on('pageerror', (error) => { throw error; }); await p.goto(url); await p.waitForFunction(() => globalThis.WorkerSession);
  const result = await p.evaluate(async () => {
    const wait = (ms) => new Promise((next) => setTimeout(next, ms)), settings = { seed: 1, civilisations: 3, size: 'small' };
    const one = await WorkerSession.start(settings, { speed: 2 }); await wait(2600); one.send({ type: 'SetSpeed', speed: 0 }); await wait(200);
    const { tick, dayCode } = one.getState(); await wait(400); const paused = one.getState().tick === tick, file = await one.save();
    const see = (hidden) => { Object.defineProperty(document, 'hidden', { value: hidden, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    one.send({ type: 'SetSpeed', speed: 2 }); await wait(300); see(true); await wait(150); const left = one.getState().tick; await wait(800); const away = one.getState().tick - left; see(false); await wait(1000); const back = one.getState().tick - left; one.close();
    const two = await WorkerSession.load(file, { speed: 0 }), loaded = two.getState().tick, again = await two.save();
    const refused = await WorkerSession.load(new Uint8Array(9)).catch((error) => [error instanceof SaveError, error.problem]);
    const many = await WorkerSession.start({ ...settings, civilisations: 99 }).catch((error) => error.message);
    return { away, back, tick, dayCode, paused, loaded, sameFile: file.join() === again.join(), refused, many };
  });
  console.log(name, JSON.stringify(result)); await p.close();
  assert.equal(result.away, 0); assert.ok(result.back >= 15 && result.back <= 22); assert.ok(result.tick >= 48 && result.tick <= 58 && result.paused && result.sameFile); assert.equal(result.loaded, result.tick); assert.equal(result.dayCode.day, 2);
  assert.deepEqual(result.refused, [true, 'not a save']); assert.match(result.many, /peoples/);
}
