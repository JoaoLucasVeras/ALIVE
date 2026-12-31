// Tries the page in a browser, then takes the report's pictures: node docs/approvals/051-changing-map/source/look.mjs
// Only some of the pictures: … look.mjs dark,phone
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
/** Opens the page. Time runs as fast as it can until this year, and then the game is paused. */
const open = async ({ width = 1280, height = 800, dark = false, scale = 1, year = 0 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(60_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url);
  p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); p.inside = () => p.frames().find((f) => f !== p.mainFrame());
  p.year = () => p.game.locator('.top').innerText().then((t) => Number(t.match(/Year (\d+)/)?.[1] ?? 1)); p.people = () => p.game.locator('.top').innerText().then((t) => Number(t.match(/People\s+(\d+)/)?.[1]));
  if (year) { await p.evaluate(() => set(50)); while ((await p.year()) < year) await p.waitForTimeout(100); await p.game.locator('.top').getByRole('button').first().click(); await p.evaluate(() => light(false)); await p.waitForTimeout(1200); }
  return p;
};
const level = async (p, name) => { await p.game.getByRole('button', { name, exact: true }).click(); await p.waitForTimeout(1500); };
const only = process.argv[2]?.split(',');
if (!only) {
  const p = await open(), first = await p.people(); assert.ok(first >= 10 && first < 15); await p.click('[data-fast="10"]'); await p.waitForTimeout(6000); assert.ok((await p.people()) > first + 3); await p.waitForFunction(() => /drawn again: \d+ part/.test(document.getElementById('count').textContent), null, { timeout: 40_000 });
  await p.click('#light'); assert.equal(await p.getAttribute('#light', 'aria-pressed'), 'false'); await p.click('#again'); await p.waitForTimeout(500); await p.game.locator('.top').waitFor(); assert.ok((await p.people()) < 20); assert.deepEqual(p.faults, []); await p.close(); console.log('buttons work');
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1920, 1080]]) { const q = await open({ width, height }); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(q.faults, []); await q.close(); } console.log('five sizes without faults');
}
const shot = async (name, options, zoom, acts) => { if (only && !only.includes(name)) return; const p = await open({ scale: 2, ...options }); if (zoom) await level(p, zoom); await acts?.(p); await p.mouse.move(2, 2); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); assert.deepEqual(p.faults, []); await p.close(); console.log(name); };
await Promise.all([shot('homes', { year: 6 }, 'Regional'), shot('far', { year: 8 }, 'Strategic')]);
await Promise.all([shot('dark', { year: 6, dark: true }, 'Regional'), shot('phone', { year: 6, width: 390, height: 844 }, '', async (p) => { await p.mouse.move(195, 420); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(400); } })]);
// The approved look, at a stage with as many places. Its own panels are left out.
for (const [name, stage, col, row, zoom] of [['mockup-far', 2, 8, 6, 0.42], ['mockup-homes', 2, 8, 6, 0.9]]) {
  if (only && !only.includes(name)) continue;
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }); await p.route(/^http/, (r) => r.abort()); await p.goto(new URL('../../../mockups/ALIVE-mockup-0.2.html', import.meta.url).href); await p.waitForFunction(() => window.alive);
  await p.addStyleTag({ content: '.panel,#about,#strip,#place{visibility:hidden!important}' }); await p.evaluate(([s, c, r, z]) => window.alive.show({ stage: s, lifted: false, cam: { x: window.alive.WIDE * (c + 0.5 * (r & 1)), y: 84 * r, z } }), [stage, col, row, zoom]); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); await p.close(); console.log(name);
}
await browser.close();
