// Tries the page in a browser, then takes the report's pictures: node docs/approvals/050-replays/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 960, dark = false, scale = 1, quick = true } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.waitForSelector('#run:enabled'); if (quick) await p.evaluate(() => globalThis.alive.quick()); return p;
};
const until = (p, tick) => p.waitForFunction((t) => globalThis.alive.tick() >= t, tick, { polling: 20 }), done = (p) => p.waitForFunction(() => globalThis.alive.state() === 'done'), says = (p) => p.innerText('#says');
const set = (p, area, level) => p.click(`[data-area=${area}][data-level=${level}]`), act = async (p, what) => { await p.click(`[data-do=${what}]`); await done(p); return says(p); };
/** A short game with commands while it runs and while it is paused. */
const game = async (p, long = 300) => {
  await set(p, 'exploration', 'high'); await p.click('#run'); await until(p, long * 0.3); await set(p, 'expansion', 'high'); await until(p, long * 0.5); await p.click('#run'); await set(p, 'exploration', 'low');
  const held = await p.evaluate(() => globalThis.alive.tick()); await p.waitForTimeout(250); assert.equal(await p.evaluate(() => globalThis.alive.tick()), held); await p.click('#run'); await until(p, long * 0.75); await set(p, 'expansion', 'normal'); await until(p, long); await act(p, 'stop');
};
{
  const p = await open(); assert.ok(await p.isDisabled('#stop')); assert.ok(await p.isDisabled('[data-do=rule]')); await game(p);
  assert.match(await says(p), /same as your game on every day/); assert.equal(await p.locator('#days .same').count(), await p.evaluate(() => globalThis.alive.game().days.length)); assert.equal(await p.locator('#commands li').count(), 4);
  assert.equal(await p.innerText('#about'), await p.innerText('#about2'));
  const [a, b] = await p.evaluate(() => ['mine', 'theirs'].map((id) => document.getElementById(id).toDataURL())); assert.equal(a, b); console.log('both maps are the same, pixel by pixel');
  console.log(await act(p, 'less')); console.log(await act(p, 'rule')); assert.match(await says(p), /different from day/); assert.ok(await p.locator('#days .not').count());
  assert.match(await act(p, 'older'), /older version of the game, 0\.2\.0\. This is version 0\.3\.0, which cannot play it/); assert.match(await act(p, 'damaged'), /damaged/); assert.match(await act(p, 'same'), /same as your game/);
  await p.click('summary'); assert.match(await p.innerText('#text'), /^ALIVE recording\n/);
  await p.fill('#seed', '7'); await p.click('[data-do=new]'); await p.waitForSelector('#run:enabled'); await p.click('#run'); await until(p, 45); assert.match(await act(p, 'stop'), /same as your game/); assert.ok(await p.isDisabled('[data-do=less]')); assert.deepEqual(p.faults, []); await p.close();
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('#run'); await until(p, 60); await act(p, 'stop'); await p.click('summary'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const shot = async (name, options, ...acts) => {
  const p = await open({ scale: 2, ...options }); await game(p, 520); for (const what of acts) await act(p, what);
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.mouse.move(0, 0); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); await p.close();
};
await Promise.all([shot('same', {}), shot('less', {}, 'less'), shot('older', {}, 'older'), shot('rule', {}, 'rule'), shot('dark', { dark: true }), shot('phone', { width: 390, height: 1560 })]);
await browser.close(); console.log('page checks passed');
