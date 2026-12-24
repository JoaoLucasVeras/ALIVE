// Tries the game in a browser: node docs/approvals/034-live-panels/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, browser = await chromium.launch();
const open = async ({ width = 1280, height = 860, dark = false, scale = 1, calm = false, before } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light', reducedMotion: calm ? 'reduce' : 'no-preference' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); if (before) await p.addInitScript(before); await p.goto(url); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); await p.waitForTimeout(400); return p;
};
const world = async (p, number) => { await p.fill('#number', String(number)); await p.click('#open'); await p.waitForTimeout(300); await p.game.locator('.top').waitFor(); };
const text = (p, where) => p.game.locator(where).innerText(), inside = (p) => p.frames().find((f) => f !== p.mainFrame());
const day = async (p) => { const [, year, season, d] = /Year (\d+) · (\w+) · day (\d+)/.exec(await text(p, '.date')); return (year - 1) * 60 + ['Spring', 'Summer', 'Autumn', 'Winter'].indexOf(season) * 15 + Number(d); };

const p = await open();
// Many worlds: each begins with a camp of ten, and nothing made up.
for (const number of [1, 7, 12, 33, 2026, 999999999]) {
  await world(p, number); assert.match(await text(p, '#settlement'), /Ashvale[\s\S]*Camp · first home[\s\S]*10 people · 1 region/); assert.match(await text(p, '.res'), /^\s*People 10\s*$/);
  for (const gone of ['Food 60', 'Give an order', 'Three tents', 'smoke']) assert.ok(!(await text(p, 'body')).includes(gone), gone);
}
// Time: days in ten seconds. Pause stands still.
await world(p, 7); for (const [name, wanted] of [['Normal speed', 5], ['Double speed', 10]]) { await p.game.locator(`[aria-label="${name}"]`).click(); const from = await day(p); await p.waitForTimeout(10_000); const went = (await day(p)) - from; console.log(`${name}: ${went} days in 10 seconds, wanted ${wanted}`); assert.ok(Math.abs(went - wanted) <= 1); }
await p.game.locator('[aria-label=Pause]').click(); await p.waitForTimeout(200); const still = await day(p); await p.waitForTimeout(2500); assert.equal(await day(p), still);
// Priorities and way of life go into the world and come back, while paused. How long until the button turns green.
const press = (area, level) => p.game.locator(`[aria-label="${area} focus"] button`, { hasText: level });
const waits = await inside(p).evaluate(async () => { const times = []; for (const level of ['High', 'Low', 'High', 'Low', 'High', 'Normal', 'High']) { const button = [...document.querySelectorAll('[aria-label="Trade focus"] button')].find((b) => b.textContent === level), from = performance.now(); button.click(); while (button.getAttribute('aria-pressed') !== 'true') await new Promise((next) => setTimeout(next, 0)); times.push(performance.now() - from); } return times; });
console.log(`a priority answers after ${Math.max(...waits).toFixed(0)} ms at most`); assert.ok(Math.max(...waits) < 100);
await press('Culture', 'High').click(); await press('Expansion', 'High').click(); assert.match(await text(p, '#guidance'), /Two areas are already High/); assert.equal(await press('Expansion', 'Normal').getAttribute('aria-pressed'), 'true');
await p.game.locator('#life-food').selectOption('0'); await p.waitForTimeout(150); assert.equal(await p.game.locator('#life-food').inputValue(), '0');
// Only panels with news are drawn again.
const before = await inside(p).evaluate(() => ({ ...drawn })); await p.game.locator('[aria-label="Double speed"]').click(); const from = await day(p); await p.waitForTimeout(8000); const after = await inside(p).evaluate(() => ({ ...drawn })), days = (await day(p)) - from;
const more = Object.fromEntries(Object.keys(after).map((k) => [k, after[k] - (before[k] ?? 0)]).filter(([, n]) => n)); console.log(`${days} days, 20 ticks each; drawn again:`, more); assert.deepEqual(Object.keys(more), ['TopBar']); assert.ok(more.TopBar <= days + 3);
for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1920, 1080]]) { await p.setViewportSize({ width, height }); await p.waitForTimeout(150); for (const f of [p.mainFrame(), inside(p)]) assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); }
assert.deepEqual(p.faults, []); await p.close();
// Pictures on the screen while the world runs at double speed, in a small window so that the cloud computer can keep up.
const f = await open({ width: 420, height: 460 }); await f.game.locator('[aria-label="Double speed"]').click(); await f.waitForTimeout(2500);
const gaps = () => inside(f).evaluate(async () => { const list = [], work = []; new PerformanceObserver((l) => work.push(...l.getEntries().map((e) => e.duration))).observe({ type: 'longtask' }); let last = await new Promise(requestAnimationFrame); const end = last + 15_000; while (last < end) { const now = await new Promise(requestAnimationFrame); list.push(now - last); last = now; } return { pictures: list.length, late: list.filter((g) => g > 25).length, longest: Math.round(Math.max(...list)), longTasks: work.length }; });
console.log('double speed, 15 s:', await gaps()); await f.game.locator('[aria-label=Pause]').click(); console.log('paused, 15 s:', await gaps()); await f.close();
// A fault in the world is said on the screen.
const broken = () => { const Real = globalThis.Worker; if (globalThis.top !== globalThis) globalThis.Worker = class extends Real { constructor(...a) { super(...a); setTimeout(() => this.onmessage?.({ data: { type: 'stopped', reason: { message: 'a broken rule' } } }), 2500); } }; };
const q = await open({ before: broken }); await q.game.getByText('The game has stopped', { exact: true }).waitFor(); assert.match(await text(q, 'body'), /a broken rule/); assert.ok(await q.game.locator('[aria-label="Normal speed"]').isDisabled()); await q.close();
await browser.close(); console.log('all checks passed');
