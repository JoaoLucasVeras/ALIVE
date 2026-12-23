// Tries the page in a browser, then takes the report's pictures: node docs/approvals/032-fast-fingerprint/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const ready = (p) => p.waitForFunction(() => !alive.busy(), null, { timeout: 90_000 });
const open = async ({ width = 1280, height = 900, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await ready(p); await p.evaluate(() => document.fonts.ready); return p;
};
const p = await open();
// One world after another, so that they do not slow each other down.
for (const kind of ['new', 'late']) for (const size of ['small', 'medium', 'large', 'huge']) {
  await p.selectOption('#kind', kind); await ready(p); await p.selectOption('#size', size); await ready(p);
  assert.equal(await p.innerText('#agree'), '✓ The same code');
  console.log(size.padEnd(7), kind.padEnd(5), await p.innerText('#head'), '| a day:', await p.innerText('#oldday'), 'to', await p.innerText('#nowday'));
}
await p.selectOption('#size', 'large'); await ready(p);
for (let i = 0; i < 20; i++) { await p.click('#one'); assert.match(await p.innerText('#changed'), /✓ Noticed/); }
await p.click('#many'); await ready(p); assert.match(await p.innerText('#changed'), /200 of 200/);
await p.hover('#old span:nth-of-type(20)'); assert.match(await p.innerText('#tip'), /Day 1, tick 20: \d+ ms/);
await p.focus('#one'); await p.keyboard.press('Enter'); assert.match(await p.innerText('#changed'), /✓ Noticed/);
for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]]) { await p.setViewportSize({ width, height }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); }
assert.deepEqual(p.faults, []); await p.close();
const shot = async (name, options, act) => { const q = await open({ scale: 2, ...options }); await act?.(q); await q.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await q.mouse.move(0, 0); await q.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); assert.deepEqual(q.faults, []); await q.close(); };
const click = (id) => async (q) => { await q.click(id); await ready(q); };
await shot('large', {}, click('#one')); await shot('many', {}, click('#many'));
await shot('dark', { dark: true }, click('#one')); await shot('phone', { width: 390, height: 1420 }, click('#one'));
await browser.close(); console.log('page checks passed');
