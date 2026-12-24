// Tries the page in a browser, then takes the report's pictures: node docs/approvals/033-world-thread/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const ready = async (p) => { await p.waitForTimeout(60); await p.waitForFunction(() => !alive.busy(), null, { timeout: 90_000 }); };
const open = async ({ width = 1280, height = 900, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await ready(p); await p.evaluate(() => document.fonts.ready); return p;
};
const p = await open(), tick = () => p.evaluate(() => alive.state().tick), say = () => p.innerText('#say');
// Speed: ticks in three seconds.
for (const [speed, wanted] of [[1, 30], [2, 60]]) {
  await p.click(`[data-speed="${speed}"]`); await p.waitForTimeout(200);
  const [from, at] = await p.evaluate(() => [alive.state().tick, performance.now()]); await p.waitForTimeout(3000);
  const [to, end] = await p.evaluate(() => [alive.state().tick, performance.now()]), rate = ((to - from) / (end - at)) * 3000;
  console.log(`speed ${speed}: ${rate.toFixed(1)} ticks in 3 seconds, wanted ${wanted}`); assert.ok(Math.abs(rate - wanted) <= 2);
}
await p.click('[data-speed="0"]'); await p.waitForTimeout(150); const still = await tick(); await p.waitForTimeout(700); assert.equal(await tick(), still); assert.match(await p.innerText('#day'), /paused/);
// Save, go on, load: back at the saved moment. Then the same world as one played directly, both ways.
await p.click('#save'); await ready(p); await p.click('[data-speed="2"]'); await p.waitForTimeout(1500); assert.ok((await tick()) > still); await p.click('[data-speed="0"]'); await p.click('#load'); await ready(p); assert.equal(await tick(), still);
await p.click('[data-speed="2"]'); await p.waitForTimeout(800);
for (const way of ['beside', 'inside']) { if (way === 'inside') { await p.click('[data-way=inside]'); await ready(p); await p.waitForTimeout(2500); } await p.click('#same'); await ready(p); console.log(way, await say()); assert.match(await say(), /Exactly the same/); }
await p.click('[data-way=beside]'); await ready(p); await p.click('#tap'); assert.match(await p.innerText('#taps'), /1 press/); await p.focus('#tap'); await p.keyboard.press('Enter'); assert.match(await p.innerText('#taps'), /2 presses/);
for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]]) { await p.setViewportSize({ width, height }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); }
assert.deepEqual(p.faults, []); await p.close();
const shot = async (name, options, act) => { const q = await open({ scale: 2, ...options }); await act(q); await q.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await q.mouse.move(0, 0); await q.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); assert.deepEqual(q.faults, []); await q.close(); };
const played = async (q) => { await q.click('[data-speed="2"]'); await q.waitForTimeout(5000); };
await shot('beside', {}, played);
await shot('compare', { height: 1200 }, async (q) => { await played(q); await q.click('#compare'); await ready(q); });
await shot('dark', { dark: true }, async (q) => { await played(q); await q.click('#same'); await ready(q); });
await shot('phone', { width: 390, height: 1330 }, played);
await browser.close(); console.log('page checks passed');
