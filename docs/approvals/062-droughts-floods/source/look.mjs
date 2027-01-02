// Tries the page in a browser and takes the report's pictures: node docs/approvals/062-droughts-floods/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ world = 9, width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(45_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url); await p.evaluate((n) => begin(n), world); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor();
  p.inside = p.frames().find((f) => f !== p.mainFrame()); p.says = () => p.game.locator('#advisors').innerText(); p.urgent = () => p.game.locator('.urgent').innerText(); p.date = () => p.game.locator('.top').innerText(); p.eye = () => p.inside.evaluate(() => [CAMERA.x, CAMERA.y].map(Math.round).join());
  p.day = async (when, pace) => { await p.game.locator('.clock .seg button').nth(1).evaluate((b) => b.click()); await p.evaluate((n) => set(n), pace); await p.inside.evaluate((w) => new Promise((ok) => { const t = setInterval(() => { if (!new RegExp(w).test(document.querySelector('.top').innerText)) return; clearInterval(t); fast(1); document.querySelector('.clock .seg button').click(); ok(); }, 20); }), when.source); await p.evaluate(() => set(1)); await p.waitForTimeout(400); };
  p.until = async (read, when, pace = 30) => { await p.game.locator('.clock .seg button').nth(1).evaluate((b) => b.click()); await p.evaluate((n) => set(n), pace); for (const end = Date.now() + 40_000; !when.test(await read()); await p.waitForTimeout(50)) assert.ok(Date.now() < end, `${when}: ${await read()}`); await p.evaluate(() => set(1)); await p.game.locator('.clock .seg button').first().evaluate((b) => b.click()); await p.waitForTimeout(400); };
  p.bare = async () => { await p.addStyleTag({ content: 'form,#why{display:none!important}' }); await p.waitForTimeout(600); };
  p.fits = async (name) => { const r = await p.inside.evaluate(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(), a = box('#advisors'), g = box('#guidance'), t = box('.toggles'); return { in: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight, apart: !g.height || g.bottom < a.top, buttons: !t.height || t.bottom <= a.top, wide: document.documentElement.scrollWidth <= innerWidth }; }); assert.ok(Object.values(r).every(Boolean), `${name}: ${JSON.stringify(r)}`); };
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); }, shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 });
// The whole run in parts, so that the computer is never asked for more than four games at once: node look.mjs [told|fits|pictures]
const part = process.argv[2], parts = {
  told: () => [
    (async () => {
      const p = await open(); await p.bare(); await p.day(/Year 2 · Summer · day 1[0-4]/, 15); await p.until(p.says, /It has not rained for weeks\. In about 5 days the land around us dries out/, 3); await p.day(/Autumn · day [3-9]/, 5); assert.match(await p.says(), /The drought is here\. The land around us gives no food until winter\./);
      await p.day(/Winter · day [2-9]/, 8); assert.match(await p.says(), /It rains again\. The land gives food again, as much as in any winter\./); await done(p, 'the drought is told');
    })(),
    (async () => {
      const p = await open({ world: 93 }); await p.bare(); await p.day(/Year 2 · Spring · day [1-3]/, 15); await p.until(p.says, /The river is rising/, 3); await p.day(/Spring · day ([8-9]|1[0-3])/, 5); assert.match(await p.says(), /The river has flooded the land beside it/); await p.until(p.says, /The water is gone\. It left rich soil/, 3); await done(p, 'the flood is told');
    })(),
    (async () => {
      // The same drought in world 9, for people who eat freely from the start.
      const p = await open(); await p.bare(); await p.day(/Spring · day [2-9]/, 2); await p.game.locator('#life-food').selectOption('2'); await p.until(p.says, /enough to eat|[Hh]ungry/, 15); console.log((await p.date()).match(/Year.*/)[0], (await p.says()).match(/.*(enough to eat|[Hh]ungry).*/)?.[0]); await done(p, 'eating freely ends in hunger');
    })(),
  ],
  fits: () => [[320, 640], [390, 844], [900, 1000], [1280, 700], [1920, 1080]].map(async ([width, height]) => { const p = await open({ width, height }); await p.bare(); await p.day(/Year 2 · Autumn · day [2-9]/, 15); await p.fits(width); await done(p, `${width} fits`); }),
  pictures: () => [
    ...[false, true].map(async (dark) => { const p = await open({ dark, scale: 1.5 }); await p.bare(); await p.day(/Year 2 · Autumn · day ([7-9]|1[0-3])/, 12); await shot(p, dark ? 'dark' : 'drought'); await done(p, dark ? 'dark' : 'drought'); }),
    (async () => { const p = await open({ world: 93, scale: 1.5 }); await p.bare(); await p.day(/Year 2 · Spring · day (1[0-3])/, 12); await shot(p, 'flood'); await p.day(/Summer · day [2-6]/, 5); await shot(p, 'soil'); await done(p, 'flood'); })(),
    (async () => { const p = await open({ width: 390, height: 844, scale: 2 }); await p.bare(); await p.day(/Year 2 · Autumn · day ([7-9]|1[0-3])/, 12); await shot(p, 'phone'); await done(p, 'phone'); })(),
  ],
};
for (const [name, run] of Object.entries(parts)) if (!part || part === name) await Promise.all(run());
await browser.close();
