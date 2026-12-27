// Tries the page in a browser, then takes the report's pictures: node docs/approvals/043-people-food-winter/source/look.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 900, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); return p;
};
const people = (p) => p.locator('.now b').allInnerTexts();

// All 27 camps for six years, in the browser and in Node.js: every day must be the same.
const cases = ['eat_less', 'eat_half', 'gather_more'].flatMap((s) => [1, 2, 3].flatMap((foods) => [0, 1, 2].map((plan) => [s, { plan, foods }])));
const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { Camp } from '../docs/approvals/043-people-food-winter/source/camp.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8')));
  console.log(JSON.stringify(${JSON.stringify(cases)}.map(([s, c]) => { const camp = new Camp(data, s, c); for (let i = 0; i < 360; i++) camp.next(); return camp.days; })));`;
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)), maxBuffer: 1e8 }));
{
  const p = await open();
  const inPage = await p.evaluate((all) => all.map(([s, c]) => { const { Camp, data } = globalThis.alive, camp = new Camp(data, s, c); for (let i = 0; i < 360; i++) camp.next(); return camp.days; }), cases);
  assert.deepEqual(inPage, inNode); console.log('browser and Node.js agree on', cases.length, 'camps, every one of 360 days');
  assert.deepEqual(await people(p), ['10', '10', '10']);
  await p.click('#year'); assert.match(await p.innerText('#date'), /Year 2 · Spring · day 1/); await p.click('#again'); assert.match(await p.innerText('#date'), /Year 1/);
  await p.click('#play'); await p.waitForFunction(() => /day (?!1$)/.test(document.getElementById('date').textContent)); await p.click('#play'); const held = await p.innerText('#date'); await p.waitForTimeout(300); assert.equal(await p.innerText('#date'), held);
  await p.click('#all'); const usual = await people(p); assert.ok(await p.isDisabled('#play'));
  for (const b of await p.locator('[data-plan],[data-foods]').all()) { await b.click(); assert.equal(await b.getAttribute('aria-pressed'), 'true'); }
  await p.click('[data-plan="1"]'); await p.click('[data-foods="1"]'); assert.deepEqual(await people(p), usual);
  await p.hover('#camps svg >> nth=0'); assert.match(await p.innerText('#date'), /Year [34]/); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('#all'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const shot = async (name, options, plan, foods) => {
  const p = await open({ scale: 2, ...options }); await p.click(`[data-plan="${plan}"]`); await p.click(`[data-foods="${foods}"]`); await p.click('#all');
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.mouse.move(0, 0); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' });
};
await Promise.all([shot('save', {}, 0, 1), shot('needed', {}, 1, 1), shot('full', {}, 2, 1), shot('fish', {}, 1, 2), shot('grain', {}, 1, 3), shot('dark', { dark: true }, 0, 2), shot('phone', { width: 390, height: 980 }, 1, 1)]);
await browser.close(); console.log('page checks passed');
