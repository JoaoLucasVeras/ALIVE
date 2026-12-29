// Tries the page in a browser, then takes the report's pictures: node docs/approvals/045-who-does-which-job/source/look.mjs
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
const total = (all) => all.reduce((a, b) => a + b, 0), counts = async (p) => (await p.locator('#rows .got b').allInnerTexts()).map(Number);

// Every size of place from 0 to 300 people with 40 plans: the browser and Node.js must agree, and everybody must have one job.
const plans = Array.from({ length: 40 }, (_, i) => Array.from({ length: 6 }, (_, j) => ((i + 1) * (j + 3) * 7919) % 21));
const source = `import { fx, shareWorkers } from './packages/sim/src/index.ts';
  const jobs = [{ kind: 'gather', resource: 'berries' }, { kind: 'gather', resource: 'wood' }, { kind: 'craft', building: 'knappers_hut' }, { kind: 'build' }, { kind: 'haul' }, { kind: 'learn' }];
  console.log(JSON.stringify(${JSON.stringify(plans)}.map((shares) => Array.from({ length: 301 }, (_, people) => {
    const given = shareWorkers(Math.trunc((people * 60) / 100), jobs.map((job, i) => ({ ...job, share: fx(shares[i]) })));
    return jobs.map((job) => given.find((row) => row.kind === job.kind && row.resource === job.resource)?.workers ?? 0); }))));`;
const inNode = JSON.parse(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)), maxBuffer: 1e8 }));
{
  const p = await open();
  const inPage = await p.evaluate((all) => all.map((shares) => Array.from({ length: 301 }, (_, people) => globalThis.alive.sharesOut(people, shares).counts)), plans);
  assert.deepEqual(inPage, inNode);
  inNode.forEach((sizes, i) => sizes.forEach((row, people) => assert.equal(total(row), total(plans[i]) ? Math.trunc((people * 60) / 100) : 0)));
  console.log('browser and Node.js agree on', plans.length * 301, 'cases');
  for (const [size, workers] of [[10, 6], [80, 48], [234, 140]]) for (const plan of ['food', 'build', 'even']) {
    await p.click(`[data-size="${size}"]`); await p.click(`[data-plan="${plan}"]`);
    assert.equal(await p.innerText('#workers'), String(workers)); assert.equal(total(await counts(p)), workers); assert.equal(await p.getAttribute(`[data-plan="${plan}"]`, 'aria-pressed'), 'true');
    console.log(size, plan, (await counts(p)).join(' '), '|', await p.innerText('#alone'), '|', await p.innerText('#says'));
  }
  for (let job = 0; job < 6; job++) while (await p.isEnabled(`[data-less="${job}"]`)) await p.click(`[data-less="${job}"]`);
  assert.match(await p.innerText('#says'), /plan is empty/); await p.click('[data-more="5"]'); assert.deepEqual(await counts(p), [0, 0, 0, 0, 0, 140]);
  await p.click('[data-size="10"]'); await p.click('#play'); await p.waitForFunction(() => +document.getElementById('people').textContent > 12); await p.click('#play');
  const held = await p.innerText('#people'); await p.waitForTimeout(500); assert.equal(await p.innerText('#people'), held);
  await p.locator('#slide').fill('300'); assert.ok(await p.isDisabled('#play')); await p.locator('#slide').fill('0'); assert.match(await p.innerText('#says'), /Nobody here can work/); assert.deepEqual(p.faults, []);
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.click('[data-size="234"]'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const shot = async (name, options, size, plan) => {
  const p = await open({ scale: 2, height: 960, ...options }); await p.click(`[data-size="${size}"]`); await p.click(`[data-plan="${plan}"]`);
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.mouse.move(0, 0); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' });
};
await Promise.all([shot('camp', {}, 10, 'food'), shot('building', {}, 10, 'build'), shot('even', {}, 80, 'even'), shot('town', {}, 234, 'food'), shot('dark', { dark: true }, 80, 'food'), shot('phone', { width: 390, height: 1000 }, 10, 'food')]);
await browser.close(); console.log('page checks passed');
