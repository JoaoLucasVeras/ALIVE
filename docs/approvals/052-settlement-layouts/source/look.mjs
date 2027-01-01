// Tries the page in a browser, then takes the report's pictures: node docs/approvals/052-settlement-layouts/source/look.mjs
// Only some of the pictures: … look.mjs dark,phone
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
/** Opens the page. Time runs as fast as it can until this year, and then the game is paused. */
const open = async ({ width = 1280, height = 800, dark = false, scale = 1, year = 0, people = 0 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(60_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url);
  p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); p.inside = () => p.frames().find((f) => f !== p.mainFrame());
  p.year = () => p.game.locator('.top').innerText().then((t) => Number(t.match(/Year (\d+)/)?.[1] ?? 1)); p.people = () => p.game.locator('.top').innerText().then((t) => Number(t.match(/People\s+(\d+)/)?.[1]));
  if (year || people) { await p.evaluate((n) => set(n), people ? 10 : 50); while ((await p.year()) < year || (await p.people()) < people) await p.waitForTimeout(100); await p.game.locator('.top').getByRole('button').first().click(); await p.evaluate(() => light(false)); await p.waitForTimeout(1200); }
  return p;
};
const level = async (p, name) => { await p.game.getByRole('button', { name, exact: true }).click(); await p.waitForTimeout(1500); };
const only = process.argv[2]?.split(',');
if (!only) {
  const p = await open(), first = await p.people(); assert.ok(first >= 10 && first < 15); await p.click('[data-fast="10"]'); await p.waitForTimeout(6000); assert.ok((await p.people()) > first + 3); await p.click('#light'); assert.equal(await p.getAttribute('#light', 'aria-pressed'), 'true'); await p.waitForFunction(() => /drawn again: \d+ part/.test(document.getElementById('count').textContent), null, { timeout: 40_000 });
  await p.click('#again'); await p.waitForTimeout(500); await p.game.locator('.top').waitFor(); assert.ok((await p.people()) < 20); assert.deepEqual(p.faults, []); await p.close(); console.log('buttons work');
  await Promise.all([[320, 640], [390, 844], [768, 1024], [1920, 1080]].map(async ([width, height]) => { const q = await open({ width, height }); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(q.faults, []); await q.close(); })); console.log('five sizes without faults');
}
const shot = async (name, options, zoom, acts) => { if (only && !only.includes(name)) return; const p = await open({ scale: 2, ...options }); await p.addStyleTag({ content: 'form{display:none!important}' }); if (zoom) await level(p, zoom); await acts?.(p); await p.mouse.move(p.viewportSize().width / 2, 12); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); assert.deepEqual(p.faults, []); await p.close(); console.log(name); };
/** Drags the map, so that the second place comes to the middle. */
const wheel = (steps, by) => async (p) => { await p.mouse.move((p.viewportSize().width) / 2, p.viewportSize().height / 2); for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, by); await p.waitForTimeout(300); } };
/** Time runs at normal speed for a while, so that buildings are seen going up. */
const watch = (seconds) => async (p) => { const play = p.game.locator('.top').getByRole('button'); await p.evaluate(() => set(1)); await play.nth(1).click(); await p.waitForTimeout(seconds * 1000); await play.first().click(); await p.waitForTimeout(300); };
await Promise.all([shot('early', { people: 28 }), shot('grown', { year: 5 })]);
await Promise.all([shot('building', { people: 24 }, '', async (p) => { await wheel(3, -100)(p); await watch(9)(p); })]);
await Promise.all([shot('regional', { year: 5 }, 'Regional'), shot('dark', { year: 5, dark: true })]);
await Promise.all([shot('far', { year: 5 }, 'Strategic'), shot('phone', { year: 5, width: 390, height: 844 }, '', wheel(3, 100))]);
// The approved look of a village, from mockup 0.2. Its own panels are left out.
for (const [name, stage, col, row, zoom] of [['mockup-village', 1, 8, 6, 1.45]]) {
  if (only && !only.includes(name)) continue;
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }); await p.route(/^http/, (r) => r.abort()); await p.goto(new URL('../../../mockups/ALIVE-mockup-0.2.html', import.meta.url).href); await p.waitForFunction(() => window.alive);
  await p.addStyleTag({ content: '.panel,#about,#strip,#place{visibility:hidden!important}' }); await p.evaluate(([s, c, r, z]) => window.alive.show({ stage: s, lifted: false, cam: { x: window.alive.WIDE * (c + 0.5 * (r & 1)), y: 84 * r, z } }), [stage, col, row, zoom]); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); await p.close(); console.log(name);
}
await browser.close();
