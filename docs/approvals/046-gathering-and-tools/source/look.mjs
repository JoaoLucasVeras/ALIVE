// Tries the page in a browser, then takes the report's pictures: node docs/approvals/046-gathering-and-tools/source/look.mjs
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
const says = (p) => p.innerText('#says');

// All 24 camps for three years, in the browser and in Node.js: every day must be the same.
const cases = [10, 30].flatMap((people) => ['berries', 'both'].flatMap((food) => ['now', 'two', 'strong'].flatMap((flint) => [false, true].map((tools) => [{ people, food, flint }, tools]))));
const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { Camp } from '../docs/approvals/046-gathering-and-tools/source/camp.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8')));
  console.log(JSON.stringify(${JSON.stringify(cases)}.map(([c, t]) => { const camp = new Camp(data, c, t); for (let i = 0; i < 180; i++) camp.next(); return camp.days; })));`;
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)), maxBuffer: 1e8 }));
{
  const p = await open();
  const inPage = await p.evaluate((all) => all.map(([c, t]) => { const { Camp, data } = globalThis.alive, camp = new Camp(data, c, t); for (let i = 0; i < 180; i++) camp.next(); return camp.days; }), cases);
  assert.deepEqual(inPage, inNode); console.log('browser and Node.js agree on', cases.length, 'camps, every one of 180 days');
  for (let i = 0; i < cases.length; i += 2) {
    const [hand, tool] = [inNode[i], inNode[i + 1]], after = [60, 180].map((d) => `${((tool[d].wood / hand[d].wood - 1) * 100).toFixed(0)}%`), later = (tool[180].wood - tool[60].wood) / (hand[180].wood - hand[60].wood) - 1;
    assert.ok([...hand, ...tool].every((d) => !d.hungry)); console.log(JSON.stringify(cases[i][0]), 'more wood after 1 and 3 years', after.join(' '), '| in years 2 and 3', `${(later * 100).toFixed(0)}%`, '| wood', hand[180].wood, tool[180].wood, '| hides', hand[180].hides, tool[180].hides, '| tools made', tool[180].made, '| forest left', hand[180].forest, tool[180].forest);
  }
  assert.match(await says(p), /food for 15 days/); await p.click('#year'); assert.match(await p.innerText('#date'), /Year 2 · Spring · day 1/); assert.match(await says(p), /more wood/);
  // Without new tools the store runs dry and work slows down. Making them again brings the pace back.
  await p.click('#stop'); assert.equal(await p.innerText('#stop'), 'Make tools again'); await p.click('#year'); assert.match(await p.locator('#camps section').nth(1).innerText(), /×1\s*work rate\s*▲ No tools/);
  await p.click('#stop'); await p.click('#year'); assert.match(await p.locator('#camps section').nth(1).innerText(), /×1.25\s*work rate\s*● Tools for everyone/); assert.ok(await p.isDisabled('#play'));
  await p.click('#again'); assert.match(await p.innerText('#date'), /Year 1/);
  await p.click('#play'); await p.waitForFunction(() => /day (?!1$)/.test(document.getElementById('date').textContent)); await p.click('#play'); const held = await p.innerText('#date'); await p.waitForTimeout(300); assert.equal(await p.innerText('#date'), held);
  for (const b of await p.locator('[data-people],[data-food],[data-flint]').all()) { await b.click(); assert.equal(await b.getAttribute('aria-pressed'), 'true'); assert.equal(await p.innerText('#date'), held); }
  await p.click('#all'); await p.hover('#camps svg >> nth=0'); assert.match(await p.innerText('#date'), /Year [12]/); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('#all'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
// Late autumn of the third year, when people do several things.
const autumn = (p) => p.evaluate(() => globalThis.alive.pass(160));
const shot = async (name, options, pick, act) => {
  const p = await open({ scale: 2, ...options }); for (const one of pick) await p.click(one); await (act ?? autumn)(p);
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.mouse.move(0, 0); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' });
};
const runOut = async (p) => { await p.click('#year'); await p.click('#stop'); await p.click('#year'); };
await Promise.all([shot('camp', {}, []), shot('stopped', {}, [], runOut), shot('thirty', {}, ['[data-people="30"]']), shot('two', {}, ['[data-flint="two"]']), shot('dark', { dark: true }, []), shot('phone', { width: 390, height: 1000 }, [])]);
await browser.close(); console.log('page checks passed');
