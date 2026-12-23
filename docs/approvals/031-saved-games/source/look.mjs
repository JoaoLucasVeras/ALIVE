// Tries the page in a browser, then takes the report's pictures: node docs/approvals/031-saved-games/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 860, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.evaluate(() => { alive.quick(); return document.fonts.ready; }); return p;
};
const click = async (p, name) => { await p.click(`[data-do=${name}]`); await p.waitForFunction(() => !document.querySelector('[data-do=save]').disabled); };
const verdict = (p) => p.innerText('#verdict'), print = (p) => p.evaluate(() => alive.print()), refused = (p) => p.innerText('#refused');

// A file saved in the browser loads in Node.js, and one saved in Node.js loads in the browser.
const inNode = (file, days) => JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', `
  import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { hashWorld, loadWorld, saveWorld, step } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))), world = await loadWorld(new Uint8Array(JSON.parse(readFileSync(0, 'utf8'))), data), first = hashWorld(world);
  for (let i = 0; i < ${days * 20}; i++) step(world, data);
  console.log(JSON.stringify({ first, print: hashWorld(world), file: [...await saveWorld(world, data)] }));`], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)), input: JSON.stringify(file), maxBuffer: 1e8 }));
for (const [size, seed] of [['small', '6'], ['medium', '77'], ['large', '4242']]) {
  const p = await open(); await p.selectOption('#size', size); await p.fill('#seed', seed); await p.click('#new'); await click(p, 'play'); await click(p, 'save');
  const node = inNode(await p.evaluate(() => alive.file()), 5); assert.equal(node.first, await print(p));
  assert.equal(await p.evaluate((file) => alive.take(file), node.file), node.print);
  assert.deepEqual(p.faults, []); console.log(size, 'world: browser to Node.js and back,', await p.evaluate(() => alive.size()), 'bytes'); await p.close();
}
{
  const p = await open(); for (const name of ['load', 'damaged', 'half', 'older', 'newer', 'other']) assert.ok(await p.isDisabled(`[data-do=${name}]`));
  for (const name of ['play', 'play', 'save']) await click(p, name); const saved = await print(p), known = await p.innerText('#known');
  await click(p, 'play'); await click(p, 'play'); const later = await print(p); assert.notEqual(later, saved); assert.notEqual(await p.innerText('#known'), known);
  await click(p, 'load'); assert.equal(await print(p), saved); assert.equal(await p.innerText('#known'), known); assert.match(await verdict(p), /Back on day 21, exactly/);
  await click(p, 'play'); await click(p, 'play'); assert.equal(await print(p), later); assert.match(await verdict(p), /Day 41 is exactly the same/); assert.equal(await p.locator('#list .same').count(), 6);
  for (const [name, message] of [['damaged', /is damaged/], ['half', /is damaged/], ['older', /older version of the game, 0\.1\.0/], ['newer', /newer version of the game, 0\.3\.0/], ['other', /not an ALIVE save/]]) { await click(p, name); assert.match(await refused(p), message); assert.equal(await print(p), later); assert.match(await verdict(p), /still here, on day 41/); }
  await click(p, 'load'); assert.ok(await p.isHidden('#refused')); assert.equal(await print(p), saved);
  await p.focus('[data-do=play]'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /Day 31/.test(document.getElementById('day').textContent));
  for (const seed of ['abc', '', '1']) { await p.fill('#seed', seed); await p.click('#new'); assert.equal(await p.innerText('#day'), 'Day 1'); assert.ok(await p.isDisabled('[data-do=load]')); }
  assert.deepEqual(p.faults, []); await p.close();
}
// Without the quick mode, as a player sees it: days pass one by one.
{ const p = await browser.newPage(); await p.goto(url); await p.click('[data-do=play]'); await p.waitForFunction(() => /played for the first time/.test(document.getElementById('verdict').textContent)); assert.equal(await p.innerText('#day'), 'Day 11'); await p.close(); }
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await click(p, 'save'); await click(p, 'older'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const start = ['play', 'play', 'save'], on = ['play', 'play'];
const shot = async (name, options, ...tries) => { const p = await open({ scale: 2, ...options }); for (const one of tries) await click(p, one); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); await p.close(); };
await Promise.all([shot('saved', {}, ...start), shot('later', {}, ...start, ...on), shot('back', {}, ...start, ...on, 'load')]);
await Promise.all([shot('same', {}, ...start, ...on, 'load', ...on), shot('damaged', {}, ...start, ...on, 'damaged'), shot('older', {}, ...start, ...on, 'older')]);
await Promise.all([shot('dark', { dark: true }, ...start, ...on, 'load', ...on), shot('phone', { width: 390, height: 1040 }, ...start, ...on, 'load', ...on)]);
await browser.close(); console.log('page checks passed');
