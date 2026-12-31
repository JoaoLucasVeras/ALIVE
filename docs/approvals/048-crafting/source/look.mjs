// Tries the page in a browser, then takes the report's pictures: node docs/approvals/048-crafting/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); return p;
};
// Every good of the page in six ways, 60 days each, in the browser and in Node.js: every day must be the same.
const play = `(Shop, data, ids) => ids.flatMap((recipe) => [[5, 1, 5, 1, 1], [1, 1, 5, 1.25, 3], [8, 1, 5, 1.5, 20], [7, 0, 5, 1.25, 4], [3, 1, 3, 1, 0], [20, 2, 10, 1.5, 9]].map(([people, buildings, places, tools, supply]) => { const shop = new Shop(data, { recipe, people, buildings, places, tools, supply }); for (let i = 0; i < 60; i++) shop.next(); return shop.days; }))`;
const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { offered, Shop } from '../docs/approvals/048-crafting/source/shop.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))); console.log(JSON.stringify((${play})(Shop, data, offered(data).map((r) => r.id))));`;
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)), maxBuffer: 1e8 }));
{
  const p = await open(), says = () => p.innerText('#says'), click = async (what, times = 1) => { for (let i = 0; i < times; i++) await p.click(what); };
  assert.deepEqual(await p.evaluate(`(${play})(alive.Shop, alive.data, alive.recipes.map((r) => r.id))`), inNode); console.log('browser and Node.js agree on', inNode.length, 'runs of 60 days');
  await click('#day', 6); assert.match(await says(), /Ran out of stone and wood/);
  await click('[data-more=supply]', 2); await click('#day', 2); assert.match(await says(), /Everybody worked/);
  await click('[data-more=people]', 3); await click('#day'); assert.match(await says(), /3 people found no place/); await click('[data-more=buildings]'); await click('[data-more=supply]', 3); await click('#day', 2); assert.match(await says(), /Everybody worked/);
  await p.selectOption('#good', 'smoked_food'); await click('[data-less=supply]', 6); await click('#all'); assert.match(await says(), /Ran out of fish or game and wood/); assert.ok(await p.isDisabled('#play'));
  await p.selectOption('#good', 'planks'); await click('[data-less=buildings]', 2); await click('#day'); assert.match(await says(), /Everybody worked/); assert.match(await p.innerText('#huts'), /By hand/);
  await p.selectOption('#good', 'bronze'); await click('#day'); assert.match(await says(), /There is no smelter/);
  await p.selectOption('#good', 'charcoal'); await click('[data-more=buildings]', 4); await click('[data-tools="1.5"]'); await click('[data-places="10"]'); await click('[data-more=people]', 12); await click('[data-more=supply]', 20); assert.ok(await p.isDisabled('[data-more=people]')); await click('#all'); assert.match(await says(), /no room for more charcoal/);
  await click('#again'); await click('#play'); await p.waitForFunction(() => /Day [2-9]/.test(document.getElementById('date').textContent)); await click('#play'); const held = await p.innerText('#date'); await p.waitForTimeout(800); assert.equal(await p.innerText('#date'), held);
  await p.hover('#charts svg >> nth=0', { position: { x: 40, y: 60 } }); assert.match(await p.innerText('#date'), /Day 1 /); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('#all'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const days = (n) => (p) => p.evaluate((d) => globalThis.alive.pass(d), n), good = (id) => (p) => p.selectOption('#good', id), more = (key, n) => async (p) => { for (let i = 0; i < n; i++) await p.click(`[data-more=${key}]`); };
const shot = async (name, options, acts) => {
  const p = await open({ scale: 2, height: 720, ...options }); for (const act of acts) await (typeof act === 'string' ? p.click(act) : act(p));
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.mouse.move(0, 0); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' });
};
await Promise.all([shot('short', {}, [days(20)]), shot('steady', {}, [more('supply', 2), days(40)]), shot('hand', {}, [good('planks'), more('people', 4), more('supply', 3), days(40)]), shot('crowded', {}, [more('people', 3), more('supply', 3), days(20)]), shot('dark', { dark: true }, [days(20), more('supply', 3), days(20)]), shot('phone', { width: 390, height: 1240 }, [days(25)])]);
await browser.close(); console.log('page checks passed');
