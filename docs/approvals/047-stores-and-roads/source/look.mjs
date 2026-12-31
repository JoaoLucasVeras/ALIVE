// Tries the page in a browser, then takes the report's pictures: node docs/approvals/047-stores-and-roads/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 900, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); return p;
};

// 24 games of three years, in the browser and in Node.js: every day must be the same. In half of them the road is built and cut every ten days.
const cases = [25, 50, 100].flatMap((keeps) => [[false, false], [true, false], [true, true]].flatMap((houses) => [false, true].map((road) => ({ keeps, road, houses, baskets: false, pottery: false }))))
  .concat([25, 50].flatMap((keeps) => [false, true].map((road) => ({ keeps, road, houses: [false, false], baskets: true, pottery: false }))), [false, true].map((road) => ({ keeps: 50, road, houses: [false, false], baskets: true, pottery: true })));
const play = `(all, Land, data, flip) => all.map((c) => { const land = new Land(data, c); for (let i = 0; i < 180; i++) { if (flip && i % 10 === 9) land.choose({ ...c, road: i % 20 === 9 }); land.next(); } return land.days; })`;
const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { Land } from '../docs/approvals/047-stores-and-roads/source/land.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))), play = ${play}; console.log(JSON.stringify([false, true].map((flip) => play(${JSON.stringify(cases)}, Land, data, flip))));`;
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)), maxBuffer: 1e8 }));
{
  const p = await open();
  const inPage = await p.evaluate(`[false, true].map((flip) => (${play})(${JSON.stringify(cases)}, alive.Land, alive.data, flip))`);
  assert.deepEqual(inPage, inNode); console.log('browser and Node.js agree on', cases.length * 2, 'games, every one of 180 days');
  // Building and cutting a road loses nothing, when nothing is over the room to begin with.
  inNode[1].forEach((days, i) => { if (cases[i].keeps >= 50) assert.equal(days.reduce((n, d) => n + d.lost, 0), 0); });
  cases.forEach((c, i) => { const days = inNode[0][i], n = (f) => days.reduce((a, d) => a + f(d), 0); console.log(JSON.stringify(c), 'hungry days', n((d) => +d.hungry[0]), n((d) => +d.hungry[1]), '| went bad a year', Math.round(n((d) => d.spoilt) / 3), '| days of food as winter begins', days[105].stores.map((s) => s.days.toFixed(1)).join(' '), '| people', days[180].people.join(' ')); });

  await p.click('#road'); assert.match(await p.innerText('#stores'), /One store for both/); assert.equal(await p.locator('#stores section').count(), 1);
  await p.click('#road'); assert.equal(await p.locator('#stores section').count(), 2);
  await p.click('[data-house="0"]'); assert.match(await p.innerText('#stores section >> nth=0'), /Room for 200 of each good/);
  await p.click('[data-knows="baskets"]'); await p.click('[data-knows="pottery"]'); assert.match(await p.innerText('#stores section >> nth=0'), /Room for 600 of each food and 200/);
  await p.click('#season'); await p.click('[data-keeps="25"]'); assert.match(await p.innerText('#date'), /Year 1 · Spring · day 1/); assert.match(await p.innerText('#stores section >> nth=1'), /Room for 75 of each food and 25/);
  await p.click('#play'); await p.waitForFunction(() => /day (?!1$)/.test(document.getElementById('date').textContent)); await p.click('#play'); const held = await p.innerText('#date'); await p.waitForTimeout(400); assert.equal(await p.innerText('#date'), held);
  await p.click('#all'); assert.ok(await p.isDisabled('#road')); await p.hover('#charts svg >> nth=0'); assert.match(await p.innerText('#date'), /Year [12]/); await p.click('#again'); assert.ok(await p.isEnabled('#road')); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('#all'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const days = (n) => (p) => p.evaluate((d) => globalThis.alive.pass(d), n);
const shot = async (name, options, acts) => {
  const p = await open({ scale: 2, height: 800, ...options }); for (const act of acts) await (typeof act === 'string' ? p.click(act) : act(p));
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.mouse.move(0, 0); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' });
};
await Promise.all([shot('apart', {}, [days(118)]), shot('joined', {}, ['#road', days(118)]), shot('storehouse', {}, ['[data-house="0"]', '[data-knows="baskets"]', days(104)]), shot('little', {}, ['[data-keeps="25"]', days(118)]), shot('dark', { dark: true }, [days(60), '#road', days(60)]), shot('phone', { width: 390, height: 1000 }, ['#road', days(100)])]);
await browser.close(); console.log('page checks passed');
