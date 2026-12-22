// Tries the page in a browser, then takes the report's pictures: node docs/approvals/025-map-state/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.evaluate(() => document.fonts.ready); return p;
};
const print = (p) => p.innerText('#hash'), press = (p, name) => p.getByRole('button', { name, exact: true }).click(), at = (p, id) => p.locator(`#map .hex[data-id="${id}"]`).click();
const make = async (p, seed, civs) => { await p.fill('#seed', String(seed)); await p.selectOption('#civs', String(civs)); await press(p, 'Make the world'); return print(p); };

// The browser and Node.js must make the same worlds.
const worlds = [[1, 3], [2027, 3], [2027, 7], [999999999, 1]];
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', `
  import json from '@alive/data/game_data.json' with { type: 'json' }; import { createWorld, hashWorld } from '@alive/sim';
  console.log(JSON.stringify(${JSON.stringify(worlds)}.map(([seed, civilisations]) => hashWorld(createWorld({ seed, civilisations }, json)))));`], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }));
{
  const p = await open(), seen = [];
  for (const [seed, civs] of worlds) seen.push(await make(p, seed, civs));
  assert.deepEqual(seen, inNode); console.log('browser and Node.js agree on', seen.join(' '));
  assert.equal(new Set(seen).size, 4);
  const first = await make(p, 2027, 3); assert.equal(await make(p, 2027, 3), first); assert.equal(await p.innerText('#same'), 'The same as before');
  for (let id = 0; id < 140; id++) { await p.evaluate((i) => document.querySelector(`#map .hex[data-id="${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles: true })), id); const text = await p.innerText('#card'); assert.ok(text.includes(`${id}, column`) && !/undefined|NaN/.test(text), text); }
  await at(p, 60); for (const name of ['People 1 holds it', 'People 2 claims it', 'People 1 sees it']) { const old = await print(p); await press(p, name); assert.notEqual(await print(p), old, name); }
  assert.match(await p.innerText('#card'), /People 1: 1, People 2: 0.5/);
  await p.selectOption('#eyes', '0'); assert.equal(await p.locator('#map .hex:not([fill="var(--fog)"])').count(), 7);
  await p.selectOption('#eyes', '1'); assert.match(await p.innerText('#card'), /Unknown land/); assert.doesNotMatch(await p.innerText('#card'), /Ground|Claims/);
  await p.focus('#map'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); assert.match(await p.innerText('#card'), /88, column 4, row 6/);
  const said = {}; for (const name of ['Lose a region', 'River on one bank', 'Ground of 90%', 'Site in the sea', 'Nothing wrong']) { await press(p, name); said[name] = await p.innerText('#result'); assert.equal(said[name].startsWith('Accepted'), name === 'Nothing wrong', name); }
  console.log(said); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await at(p, 80);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []);
}));
const shot = async (name, options, act) => { const p = await open({ scale: 2, ...options }); await act(p); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 82, type: 'jpeg' }); };
const lived = async (p) => {
  for (const id of [59, 60, 45, 46, 73]) { await at(p, id); await press(p, 'People 1 holds it'); }
  for (const id of [60, 46]) { await at(p, id); await press(p, 'People 2 claims it'); await press(p, 'People 1 sees it'); }
};
await Promise.all([
  shot('new', {}, (p) => at(p, 57)), shot('changed', {}, lived),
  shot('fog', {}, async (p) => { await lived(p); await p.selectOption('#eyes', '0'); }),
  shot('dark', { dark: true }, lived), shot('phone', { width: 390, height: 844 }, (p) => at(p, 80)),
]);
await browser.close();
