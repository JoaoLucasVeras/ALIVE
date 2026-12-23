// Tries the page in a browser, then takes the report's pictures: node docs/approvals/028-deposits/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 760, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.evaluate(() => document.fonts.ready); return p;
};
const days = (p, n) => p.evaluate((many) => globalThis.alive.days(many), n);
const example = async (p, name, n) => { await p.click(`[data-try=${name}]`); await p.click('#play'); const at = await p.innerText('#date'); await days(p, n); return at; };
const row = (p, name) => p.locator('.dep', { has: p.getByRole('button', { name, exact: true }) }).innerText();

// The same worlds, used for a while and grown back for 30 days, in the browser and in Node.js.
const seeds = [1, 2, 3, 77, 4242, 123456789];
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', `
  import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts';
  import { createWorld, fx, hashWorld, step, takeFrom, TICKS_PER_DAY } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8')));
  console.log(JSON.stringify(${JSON.stringify(seeds)}.map((seed) => { const w = createWorld({ seed, civilisations: 3, size: 'small' }, data);
    for (const d of w.deposits) takeFrom(d, fx(d.id % 700)); for (let i = 0; i < 30 * TICKS_PER_DAY; i++) step(w, data); return hashWorld(w); })));`], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }));
{
  const p = await open(), inPage = []; for (const seed of seeds) inPage.push(await p.evaluate((n) => globalThis.alive.print(n), seed));
  assert.deepEqual(inPage, inNode); console.log('browser and Node.js agree on', new Set(inPage).size, 'worlds');
  // The four examples end where the numbers of the design say.
  await example(p, 'five', 300); assert.match(await row(p, 'Forest'), /1,000 of 1,000[\s\S]*Grows back 5 a day, enough for 5 workers/);
  await example(p, 'fifteen', 150); assert.match(await row(p, 'Forest'), /5 of 1,000/);
  for (let i = 0; i < 15; i++) await p.getByRole('button', { name: 'Forest: fewer workers' }).click(); await days(p, 210); assert.match(await row(p, 'Forest'), /1,000 of 1,000/);
  await example(p, 'quarry', 180); assert.match(await row(p, 'Quarry'), /0 of 2,000[\s\S]*Empty for good/); await days(p, 60); assert.match(await row(p, 'Quarry'), /0 of 2,000/);
  await example(p, 'field', 0); const at = 300; await p.click('#again'); assert.match(await p.innerText('#date'), /Year 1, day 1$/);
  await p.click('[data-try=field]'); await p.click('#play'); await p.waitForTimeout(50); const been = Number((await p.innerText('#date')).match(/day (\d+)/)[1]) - 1; await days(p, at - been); assert.match(await row(p, 'Farmland'), /70% fertile/); await days(p, 300); assert.match(await row(p, 'Farmland'), /100% fertile/);
  // Time runs by itself, stops, and goes a year on.
  await p.click('#again'); await p.click('#play'); await p.waitForTimeout(700); await p.click('#play'); const now = await p.innerText('#date'); assert.notEqual(now, 'Year 1, day 1'); await p.waitForTimeout(200); assert.equal(await p.innerText('#date'), now); await p.click('#year'); assert.match(await p.innerText('#date'), /Year 2/);
  // Hidden things, every kind on the map, the keyboard, the chart and its table.
  await p.click('#again'); await p.selectOption('#show', 'copper_ore'); assert.match(await p.innerText('#key'), /Copper vein is hidden/); await p.selectOption('#knows', '1'); assert.match(await p.innerText('#key'), /A disc shows/);
  for (const know of ['0', '1', '2', '3']) { await p.selectOption('#knows', know); for (const id of await p.locator('#show option').evaluateAll((all) => all.map((one) => one.value))) await p.selectOption('#show', id); }
  await p.focus('#map'); const was = await p.innerText('#title'); await p.keyboard.press('ArrowRight'); assert.notEqual(await p.innerText('#title'), was);
  await example(p, 'fifteen', 60); await p.hover('#chart'); assert.match(await p.innerText('#tip'), /Year \d+, day \d+: /); await p.click('summary'); assert.ok(await p.locator('#years tr').count() >= 2);
  await p.fill('#seed', 'abc'); await p.locator('#seed').blur(); assert.equal(await p.inputValue('#seed'), '6'); await p.fill('#seed', '12'); await p.locator('#seed').blur();
  for (const start of ['0', '1', '2', '3', '4']) { await p.selectOption('#start', { value: start }); assert.match(await p.innerText('#title'), new RegExp(`people ${Number(start) + 1}$`)); }
  assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await example(p, 'fifteen', 90); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []);
}));
const shot = async (name, options, act) => { const p = await open({ scale: 2, ...options }); await act(p); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg', fullPage: Boolean(options.width) }); };
await Promise.all([
  shot('forest', {}, (p) => example(p, 'fifteen', 60)), shot('quarry', {}, (p) => example(p, 'quarry', 180)), shot('field', {}, (p) => example(p, 'field', 480)),
  shot('dark', { dark: true }, (p) => example(p, 'fifteen', 60)), shot('phone', { width: 390, height: 844 }, (p) => example(p, 'fifteen', 60)),
  shot('ore', {}, async (p) => { await p.selectOption('#knows', '1'); await p.selectOption('#show', 'copper_ore'); }),
]);
await browser.close(); console.log('page checks passed');
