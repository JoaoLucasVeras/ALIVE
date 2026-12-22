// Tries the page in a browser, then takes the report's pictures: node docs/approvals/027-fair-starts/source/look.mjs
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
const press = (p, name) => p.getByRole('button', { name, exact: true }).click();
const make = async (p, size, shape, seed) => { await p.selectOption('#size', size); await p.selectOption('#shape', shape); await p.fill('#seed', String(seed)); await p.locator('#seed').blur(); };
const print = (p) => p.locator('#facts div', { hasText: 'Fingerprint' }).locator('dd').innerText();

// The browser and Node.js must make the same maps: every kind, three world numbers.
const kinds = ['small', 'medium', 'large', 'huge'].flatMap((size) => ['continent', 'continents', 'islands'].flatMap((shape) => [1, 77, 123456789].map((seed) => [size, shape, seed])));
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', `
  import { mapOf, mapPrint } from './tools/src/maps.ts';
  console.log(JSON.stringify(${JSON.stringify(kinds)}.map(([size, shape, seed]) => mapPrint(mapOf({ size, shape }, seed)))));`], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }));
{
  const p = await open(), seen = [];
  for (const kind of kinds) { await make(p, ...kind); seen.push(await print(p)); }
  assert.deepEqual(seen, inNode); console.log('browser and Node.js agree on', new Set(seen).size, 'maps');
  await make(p, 'medium', 'continent', 1); const first = await print(p); await press(p, 'Next map'); assert.notEqual(await print(p), first);
  assert.equal(await p.inputValue('#seed'), '2'); await make(p, 'medium', 'continent', 1); assert.equal(await print(p), first);
  // Regions can be chosen when zoomed in and moved, and the card belongs to the place pointed at.
  const box = await p.locator('#map').boundingBox(), mid = [box.x + box.width / 2, box.y + box.height / 2];
  await p.mouse.click(...mid); const at = await p.innerText('#card'); assert.match(at, /column 3\d, row 2\d/); assert.match(at, /Ground/);
  await press(p, 'Zoom in'); await press(p, 'Zoom in'); await p.mouse.move(...mid); await p.mouse.down(); await p.mouse.move(mid[0] + 200, mid[1], { steps: 4 }); await p.mouse.up();
  assert.equal(await p.innerText('#card'), at); await p.mouse.click(...mid); assert.notEqual(await p.innerText('#card'), at);
  // The starts, what lies in the land, and other numbers of peoples.
  assert.equal(await p.locator('#starts tbody tr').count(), 5); await p.getByRole('button', { name: 'Show start 2' }).click(); assert.match(await p.innerText('#card'), /Start of people 2/);
  const facts = () => p.innerText('#facts'); assert.match(await facts(), /36 small peoples/);
  for (const [per, count] of [['25', 72], ['100', 18], ['50', 36]]) { await p.selectOption('#per', per); assert.match(await facts(), new RegExp(`${count} small peoples`)); }
  await p.selectOption('#civs', '2'); assert.equal(await p.locator('#starts tbody tr').count(), 2); await p.selectOption('#civs', '5');
  const finds = await p.locator('#find option').evaluateAll((all) => all.map((one) => one.value)); assert.equal(finds.length, 30);
  for (const id of finds) await p.selectOption('#find', id);
  await p.selectOption('#find', 'horses'); assert.match(await facts(), /Horses in \d+ regions/); await p.selectOption('#find', '');
  await p.selectOption('#size', 'huge'); assert.equal(await p.locator('#starts tbody tr').count(), 16); await p.selectOption('#size', 'medium');
  for (const view of ['heat', 'rain', 'ground']) await p.selectOption('#view', view);
  await press(p, 'Show 12 at once'); assert.equal(await p.locator('#many button').count(), 12); await press(p, 'Next map'); assert.equal(await p.inputValue('#seed'), '13');
  await p.getByRole('button', { name: 'World 15' }).click(); assert.equal(await p.inputValue('#seed'), '15'); assert.ok(await p.locator('#map').isVisible());
  await p.fill('#seed', 'abc'); await p.locator('#seed').blur(); assert.equal(await p.inputValue('#seed'), '1'); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
  await press(p, 'Show 12 at once'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []);
}));
const shot = async (name, options, act) => { const p = await open({ scale: 2, ...options }); await act(p); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); };
const find = (id) => async (p) => { await make(p, 'medium', 'continent', 6); await p.selectOption('#find', id); };
await Promise.all([
  shot('continent', {}, (p) => make(p, 'medium', 'continent', 6)), shot('continents', {}, (p) => make(p, 'medium', 'continents', 5)), shot('islands', {}, (p) => make(p, 'medium', 'islands', 1)),
  shot('twelve', {}, (p) => press(p, 'Show 12 at once')), shot('horses', {}, find('horses')), shot('amber', {}, find('amber')), shot('tin', {}, find('tin_ore')),
  shot('close', {}, async (p) => { await make(p, 'medium', 'continent', 6); await p.getByRole('button', { name: 'Show start 4' }).click(); }),
  shot('small', {}, (p) => make(p, 'small', 'continent', 3)), shot('huge', {}, (p) => make(p, 'huge', 'continent', 2)),
  shot('dark', { dark: true }, (p) => make(p, 'medium', 'continent', 6)), shot('phone', { width: 390, height: 844 }, (p) => make(p, 'medium', 'continent', 6)),
]);
await browser.close();
