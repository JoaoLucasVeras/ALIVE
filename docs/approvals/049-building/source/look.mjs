// Tries the page in a browser, then takes the report's pictures: node docs/approvals/049-building/source/look.mjs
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
// Six villages of 360 days, in the browser and in Node.js: every day must be the same.
const play = `(Village, data) => [[true, 5, []], [false, 5, []], [true, 1, ['farm']], [true, 10, ['storehouse', 'knappers_hut']], [true, 3, ['farm', 'farm', 'knappers_hut']], [false, 2, ['storehouse']]].map(([houses, builders, extra]) => { const v = new Village(data, { houses, builders }); for (let i = 0; i < 360; i++) { if (i % 40 === 0 && extra[i / 40]) v.want(extra[i / 40]); v.next(); } return v.days; })`;
const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { Village } from '../docs/approvals/049-building/source/village.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))); console.log(JSON.stringify((${play})(Village, data)));`;
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)), maxBuffer: 1e8 }));
for (const days of inNode) {
  const last = days.at(-1), houses = last.buildings.filter((id) => id === 'house').length;
  // Never more people than homes, and five places for each house.
  assert.ok(days.every((d) => d.people <= d.room)); assert.equal(last.room, 10 + houses * 5);
  console.log(`${Math.floor(last.people)} people, ${houses} houses, ${last.buildings.length - houses} other buildings, ${days.filter((d) => d.hungry).length} hungry days`);
}
{
  const p = await open(), says = () => p.innerText('#says'), sites = () => p.innerText('#sites');
  assert.deepEqual(await p.evaluate(`(${play})(alive.Village, alive.data)`), inNode); console.log('browser and Node.js agree on', inNode.length, 'villages of 360 days');
  await p.click('#day'); assert.match(await says(), /Every home is full. The next house waits for wood/); await p.click('#season'); assert.match(await p.innerText('#count'), /room for 15/);
  await p.click('[data-add=farm]'); await p.click('[data-add=storehouse]'); assert.match(await sites(), /Storehouse[^]*Farm/); assert.ok(await p.isDisabled('[data-add=farm]'));
  for (let i = 0; i < 4; i++) await p.click('#less'); assert.ok(await p.isDisabled('#less')); await p.click('#season'); await p.click('#season'); for (let i = 0; i < 9; i++) await p.click('#more'); assert.ok(await p.isDisabled('#more'));
  await p.evaluate(() => globalThis.alive.pass(120)); assert.match(await p.innerText('#others'), /Storehouse[^]*Farm/);
  await p.click('[data-add=knappers_hut]'); await p.click('#all'); assert.match(await p.innerText('#others'), /Knapper/); assert.ok(await p.isDisabled('#play')); assert.ok(await p.isDisabled('[data-add=farm]'));
  await p.click('#again'); await p.click('[data-houses=no]'); await p.click('#all'); assert.match(await p.innerText('#count'), /10 people, room for 10/);
  await p.click('#again'); await p.click('#play'); await p.waitForTimeout(500); await p.click('#play'); const held = await p.innerText('#date'); await p.waitForTimeout(400); assert.equal(await p.innerText('#date'), held); assert.doesNotMatch(held, /day 1$/);
  await p.click('#season'); await p.hover('#charts svg >> nth=0', { position: { x: 34, y: 60 } }); assert.match(await p.innerText('#date'), /Year 1 · Spring · day 1$/); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('#all'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const days = (n) => (p) => p.evaluate((d) => globalThis.alive.pass(d), n);
const shot = async (name, options, acts) => {
  const p = await open({ scale: 2, height: 760, ...options }); for (const act of acts) await (typeof act === 'string' ? p.click(act) : act(p));
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.mouse.move(0, 0); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' });
};
const until = (what) => (p) => p.evaluate((w) => { for (let i = 0; i < 360 && !new RegExp(w).test(document.getElementById('sites').innerText); i++) globalThis.alive.pass(1); }, what);
await Promise.all([shot('first', {}, [until('of 3 days of work')]), shot('grown', { height: 840 }, [days(340)]), shot('never', {}, ['[data-houses=no]', days(340)]), shot('list', {}, [days(200), '[data-add=farm]', '[data-add=knappers_hut]', until('of 5 days of work')]), shot('dark', { dark: true }, [days(280)]), shot('phone', { width: 390, height: 1340 }, [days(240)])]);
await browser.close(); console.log('page checks passed');
