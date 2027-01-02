// Tries the page in a browser and takes the report's pictures: node docs/approvals/061-research/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(45_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor();
  p.inside = p.frames().find((f) => f !== p.mainFrame()); p.says = () => p.game.locator('#advisors').innerText(); p.urgent = () => p.game.locator('.urgent').innerText(); p.date = () => p.game.locator('.top').innerText(); p.eye = () => p.inside.evaluate(() => [CAMERA.x, CAMERA.y].map(Math.round).join());
  p.day = async (when, pace) => { await p.evaluate((n) => set(n), pace); await p.inside.evaluate((w) => new Promise((ok) => { const t = setInterval(() => { if (!new RegExp(w).test(document.querySelector('.top').innerText)) return; clearInterval(t); fast(1); document.querySelector('.clock .seg button').click(); ok(); }, 20); }), when.source); await p.evaluate(() => set(1)); await p.waitForTimeout(400); };
  p.until = async (read, when, pace = 30) => { await p.evaluate((n) => set(n), pace); for (const end = Date.now() + 40_000; !when.test(await read()); await p.waitForTimeout(50)) assert.ok(Date.now() < end, `${when}: ${await read()}`); await p.evaluate(() => set(1)); await p.game.locator('.clock .seg button').first().evaluate((b) => b.click()); await p.waitForTimeout(400); };
  p.bare = async () => { await p.addStyleTag({ content: 'form,#why{display:none!important}' }); await p.waitForTimeout(600); };
  p.fits = async (name) => { const r = await p.inside.evaluate(() => { const box = (s) => document.querySelector(s).getBoundingClientRect(), a = box('#advisors'), g = box('#guidance'), t = box('.toggles'); return { in: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight, apart: !g.height || g.bottom < a.top, buttons: !t.height || t.bottom <= a.top, wide: document.documentElement.scrollWidth <= innerWidth }; }); assert.ok(Object.values(r).every(Boolean), `${name}: ${JSON.stringify(r)}`); };
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); }, shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 });
await Promise.all([
  (async () => {
    // The first thing people learn: the line counts up, the news says what it changes, and the top bar has it too.
    const p = await open(); await p.until(p.says, /Foraging lore is [1-9]\d?% done/, 10); await p.game.locator('.clock .seg button').nth(1).click(); await p.until(p.says, /We have learned foraging lore, so we find more berries, grapes and olives\./, 15); await done(p, 'learning is told');
  })(),
  (async () => {
    // Both controls that count from now on say what they do, and the others still say "Counts later".
    const p = await open(); await p.day(/Spring · day [2-9]/, 2); const panel = p.game.locator('#guidance'); await panel.getByRole('group', { name: 'Technology focus' }).getByText('High').click(); await p.waitForTimeout(300); assert.match(await panel.innerText(), /before most other work/); assert.equal(await panel.getByText('Counts later').count(), 7);
    await p.game.locator('#life-learning').selectOption('2'); await p.waitForTimeout(300); assert.match(await panel.innerText(), /half as fast again, and work a tenth slower/); await p.game.locator('.clock .seg button').nth(1).click(); await p.until(p.says, /You chose “Everyone tries new ideas”, so we learn faster/, 10); await done(p, 'guidance is answered');
  })(),
  ...[[320, 640], [390, 844], [900, 1000], [1280, 700], [1920, 1080]].map(async ([width, height]) => { const p = await open({ width, height }); await p.bare(); await p.day(/Winter · day 1[2-5]/, 10); await p.fits(width); await done(p, `${width} fits`); }),
]);
await Promise.all([
  ...[false, true].map(async (dark) => { const p = await open({ dark, scale: 1.5 }); await p.bare(); await p.day(/Year 6 · Spring · day 1\d/, 40); await shot(p, dark ? 'dark' : 'farms'); await done(p, dark ? 'dark' : 'farms'); }),
  (async () => { const p = await open({ scale: 1.5 }); await p.bare(); await p.day(/Year 2 · Summer · day [3-9]/, 15); await shot(p, 'second-year'); await done(p, 'second year'); })(),
  (async () => { const p = await open({ width: 390, height: 844, scale: 2 }); await p.bare(); await p.day(/Year 2 · Spring · day [3-9]/, 15); await p.game.getByText('Show status').click(); await p.waitForTimeout(300); await shot(p, 'phone'); await done(p, 'phone'); })(),
]);
await browser.close();
