// Tries the page in a browser and takes the report's pictures: node docs/approvals/058-advisors/source/look.mjs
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
    // The first day is urgent and passes. A click takes the map back, from wherever it is, and marks the place.
    const p = await open(); await p.until(p.says, /everybody who can work is gathering food/, 1); await p.game.locator('.clock .seg button').nth(1).click(); await p.until(p.says, /Steward\s*Over/, 4); assert.equal(await p.urgent(), '');
    const home = await p.eye(); await p.inside.evaluate(() => CAMERA.lookAt(CAMERA.x + 700, CAMERA.y + 300)); assert.notEqual(await p.eye(), home); await p.game.locator('.feed button.msg').first().click(); await p.waitForTimeout(1500); const back = (await p.eye()).split(',').map(Number), was = home.split(',').map(Number); assert.ok(Math.hypot(back[0] - was[0], back[1] - was[1]) < 90, `${back} is not ${was}`);
    // Guidance is answered, and that answer leads nowhere.
    await p.game.locator('#life-food').selectOption('0'); await p.game.locator('.clock .seg button').nth(1).click(); await p.until(p.says, /You chose “Save for winter”, so we try to keep food for 15 days/, 10); assert.equal(await p.game.locator('div.msg', { hasText: 'You chose' }).count(), 1);
    await p.game.getByText('Hide status').click(); assert.ok(await p.game.locator('#lines').isHidden()); await done(p, 'jump, answer and fold work');
  })(),
  (async () => {
    const p = await open({ width: 390, height: 844 }); await p.bare(); await p.day(/Summer · day 1\d/, 10); assert.ok(await p.game.locator('#lines').isHidden()); await p.game.locator('button.msg').first().click(); await p.waitForTimeout(1000); assert.ok(await p.game.locator('#settlement').isHidden(), 'the map stays in sight'); await p.fits('phone'); await done(p, 'a phone keeps the map in sight');
  })(),
  ...[[320, 640], [900, 1000], [1280, 700], [1920, 1080]].map(async ([width, height]) => { const p = await open({ width, height }); await p.bare(); await p.day(/Winter · day 1[2-5]/, 10); await p.fits(width); if (width <= 860) { await p.game.getByRole('button', { name: 'Orders' }).click(); await p.waitForTimeout(300); await p.fits(width); } await done(p, `${width} fits`); }),
]);
await Promise.all([
  ...[false, true].map(async (dark) => { const p = await open({ dark, scale: 1.5 }); await p.bare(); await p.day(/Winter · day 1[45]/, 6); await shot(p, dark ? 'dark' : 'urgent'); await done(p, dark ? 'dark' : 'urgent'); }),
  (async () => { const p = await open({ scale: 1.5 }); await p.bare(); await p.day(/Year 3 · Autumn · day ([5-9]|1\d)/, 15); await shot(p, 'normal'); await p.screenshot({ path: `${out}/poster.jpg`, type: 'jpeg', quality: 80 }); await done(p, 'normal'); })(),
  (async () => { const p = await open({ width: 390, height: 844, scale: 2 }); await p.bare(); await p.day(/Winter · day 1[45]/, 6); await shot(p, 'phone'); await done(p, 'phone'); })(),
]);
await browser.close();
