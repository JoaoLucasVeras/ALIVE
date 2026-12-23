// Tries the page in a browser, then takes the report's pictures: node docs/approvals/029-fog-of-war/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 720, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.evaluate(() => document.fonts.ready); return p;
};
const days = (p, n) => p.evaluate((many) => globalThis.alive.days(many), n);
const walkOut = async (p) => days(p, await p.evaluate(() => globalThis.alive.left()));
const counts = async (p) => (await p.locator('#count b').allInnerTexts()).map((n) => Number(n.replace(',', '')));
const pick = (p, n) => p.evaluate((who) => globalThis.alive.pick(globalThis.alive.homes()[who]), n);

// The same worlds, with camps, scouts and shared maps, after 30 days in the browser and in Node.js.
const seeds = [1, 2, 3, 77, 4242, 123456789];
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', `
  import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { neighbourIds } from './packages/hex/src/index.ts';
  import { createSettlement, createWorld, hashWorld, step, TICKS_PER_DAY } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8')));
  console.log(JSON.stringify(${JSON.stringify(seeds)}.map((seed) => { const w = createWorld({ seed, civilisations: 3, size: 'small' }, data);
    w.starts.forEach((region, civ) => { w.settlements.push(createSettlement(civ, civ, region)); w.movers.push({ id: civ, civ, kind: 'scout', region }); w.civilisations[civ].mapsFrom = [(civ + 1) % 3]; });
    for (let i = 0; i < 30; i++) { for (const m of w.movers) { const near = neighbourIds(w.size, m.region); m.region = near[(i * 7 + m.id) % near.length]; } for (let t = 0; t < TICKS_PER_DAY; t++) step(w, data); } return hashWorld(w); })));`], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }));
{
  const p = await open(), inPage = []; for (const seed of seeds) inPage.push(await p.evaluate((n) => globalThis.alive.print(n), seed));
  assert.deepEqual(inPage, inNode); console.log('browser and Node.js agree on', new Set(inPage).size, 'worlds');
  const all = (await counts(p)).reduce((a, b) => a + b);
  await p.click('[data-try=new]'); assert.deepEqual(await counts(p), [19, 0, all - 19]); await pick(p, 1); assert.match(await p.innerText('#state'), /Unknown/); assert.equal(await p.innerText('#told'), '');
  // The scout walks by itself, sees the other camp, and forgets who holds it once home.
  await p.click('[data-try=scout]'); const left = await p.evaluate(() => globalThis.alive.left()); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => globalThis.alive.left()) < left);
  await walkOut(p); assert.match(await p.innerText('#told'), /The other people/); assert.equal((await counts(p))[0], 38); const seen = (await counts(p))[1];
  await p.click('[data-try=back]'); await walkOut(p); const [now, kept, never] = await counts(p); assert.equal(now, 19); assert.ok(kept > seen); assert.equal(now + kept + never, all); assert.match(await p.innerText('#state'), /Remembered/); assert.match(await p.innerText('#told'), /Held by\s+Not known/);
  await p.click('[data-try=land]'); assert.equal((await counts(p))[1], 0); assert.ok((await counts(p))[0] > 40);
  await p.click('[data-try=share]'); assert.equal((await counts(p))[0], 38); assert.match(await p.innerText('#told'), /The other people/); await p.selectOption('#eyes', '1'); assert.equal((await counts(p))[0], 38); await p.selectOption('#eyes', '0');
  await p.uncheck('#share'); assert.deepEqual((await counts(p)).slice(0, 2), [19, 19]);
  await p.click('[data-try=coast]'); assert.equal((await counts(p))[0], 19); assert.ok((await counts(p))[1] > 50);
  // Holding and letting go, by mouse and keyboard; the prospecting switch; the view without fog; worlds.
  await p.click('[data-try=new]'); assert.equal(await p.innerText('#hold'), 'Let it go'); await p.focus('#map'); await p.keyboard.press('ArrowRight'); if (await p.isEnabled('#hold')) { await p.click('#hold'); assert.match(await p.innerText('#told'), /Your people/); await p.click('#hold'); assert.match(await p.innerText('#told'), /Nobody/); }
  const at = await p.evaluate(() => globalThis.alive.spot(globalThis.alive.homes()[0])); await p.click('#map', { position: { x: at[0], y: at[1] } }); assert.match(await p.innerText('#told'), /Your people/);
  await p.selectOption('#eyes', '-1'); await pick(p, 1); assert.match(await p.innerText('#told'), /The other people/); await p.selectOption('#eyes', '0'); await p.check('#ore'); await p.uncheck('#ore'); await p.click('#next'); assert.equal(await p.innerText('#day'), 'Day 2');
  for (const seed of ['abc', '1', '12', '99']) { await p.fill('#seed', seed); await p.locator('#seed').blur(); for (const name of ['new', 'scout', 'back', 'land', 'share', 'coast']) await p.click(`[data-try=${name}]`); }
  assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('[data-try=back]'); await days(p, 5); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const shot = async (name, options, act) => { const p = await open({ scale: 2, ...options }); await act(p); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg', fullPage: Boolean(options.width) }); };
const home = async (p) => { await p.click('[data-try=back]'); await days(p, 5); };
await Promise.all([
  shot('new', {}, (p) => p.click('[data-try=new]')), shot('scout', {}, home), shot('land', {}, (p) => p.click('[data-try=land]')), shot('share', {}, (p) => p.click('[data-try=share]')),
  shot('coasts', {}, (p) => p.click('[data-try=coast]')), shot('dark', { dark: true }, home), shot('phone', { width: 390, height: 844 }, home),
]);
await browser.close(); console.log('page checks passed');
