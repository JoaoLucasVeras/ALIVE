// Tries the page in a browser, then takes the report's pictures: node docs/approvals/030-opening-choices/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 860, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.evaluate(() => document.fonts.ready); return p;
};
const click = (p, name) => p.click(`[data-try=${name}]`), print = (p) => p.innerText('#print'), verdict = (p) => p.innerText('#verdict');
const rows = (p) => p.locator('#list tr').count();

// The same choices and seeds, in the browser and in Node.js.
const mine = { focus: { expansion: 'high', trade: 'low', technology: 'high' }, wayOfLife: { work: 2, food: 0, land: 0, neighbours: 0 } };
const cases = [1, 2, 3, 77, 4242, 123456789].flatMap((seed) => [[seed, []], [seed, [mine]], [seed, [{}, mine, { wayOfLife: { food: 2 } }]]]);
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', `
  import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { createWorld, hashWorld } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8')));
  console.log(JSON.stringify(${JSON.stringify(cases)}.map(([seed, openings]) => hashWorld(createWorld({ seed, civilisations: 3, size: 'small', openings }, data)))));`], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }));
{
  const p = await open(), inPage = await p.evaluate((all) => all.map(([seed, openings]) => globalThis.alive.print(seed, openings)), cases);
  assert.deepEqual(inPage, inNode); assert.equal(new Set(inPage).size, cases.length); console.log('browser and Node.js agree on', cases.length, 'worlds');
  const skipped = await print(p); await click(p, 'skip'); assert.equal(await print(p), skipped); assert.match(await verdict(p), /Exactly the same/);
  await click(p, 'mine'); const chosen = await print(p); assert.notEqual(chosen, skipped); assert.match(await verdict(p), /Same map/);
  assert.match(await p.innerText('#holds'), /Expansion, Technology[\s\S]*Trade[\s\S]*Save for winter[\s\S]*First rival\s+Everything Normal/);
  await click(p, 'again'); assert.equal(await print(p), chosen); assert.match(await verdict(p), /Exactly the same/);
  // Refused: no new world, and the reason is told. Then lowering one lets it start.
  const before = await p.innerText('#list'); await click(p, 'three'); assert.match(await p.innerText('#refused'), /made no world. Your people: Two areas are already High/); assert.equal(await p.innerText('#list'), before); assert.match(await p.innerText('#note'), /Lower one first/);
  await p.click('[data-area=trade][data-level=normal]'); assert.equal(await p.innerText('#note'), ''); await p.click('#start'); assert.ok(await p.isHidden('#refused')); assert.match(await p.innerText('#holds'), /Technology, Culture/);
  await click(p, 'rival'); assert.match(await p.innerText('#holds'), /First rival\s+High\s+Trade, Diplomacy/); assert.equal(await rows(p), 5);
  // By hand and by keyboard: every control, for each people.
  await click(p, 'skip');
  for (const i of [0, 1, 2]) {
    await p.click(`[data-who="${i}"]`);
    for (const area of ['expansion', 'exploration', 'trade', 'diplomacy', 'technology', 'culture']) { await p.click(`[data-area=${area}][data-level=high]`); assert.equal(await p.innerText('#note'), ''); await p.focus(`[data-area=${area}][data-level=low]`); await p.keyboard.press('Enter'); assert.equal(await p.getAttribute(`[data-area=${area}][data-level=low]`, 'aria-pressed'), 'true'); }
    for (const area of ['work', 'food', 'land', 'learning', 'newcomers', 'neighbours']) for (const choice of ['0', '1', '2']) { await p.selectOption(`#life-${area}`, choice); assert.equal(await p.inputValue(`#life-${area}`), choice); }
  }
  await p.click('#start'); assert.equal((await p.innerText('#holds')).match(/Expansion, Exploration, Trade, Diplomacy, Technology, Culture/g).length, 3); assert.equal((await p.innerText('#holds')).match(/Keep it secret/g).length, 3);
  for (const seed of ['abc', '', '1', '99']) { await p.fill('#seed', seed); await p.click('#start'); } assert.match(await verdict(p), /Another map/);
  assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await click(p, 'rival'); await click(p, 'three'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const shot = async (name, options, ...tries) => { const p = await open({ scale: 2, ...options }); for (const one of tries) await click(p, one); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg', }); };
await Promise.all([
  shot('skip', {}, 'skip'), shot('mine', {}, 'mine'), shot('again', {}, 'mine', 'again'), shot('three', {}, 'mine', 'three'), shot('rival', {}, 'mine', 'rival'),
  shot('dark', { dark: true }, 'mine', 'again'), shot('phone', { width: 390, height: 980 }, 'mine'),
]);
await browser.close(); console.log('page checks passed');
