// Tries the mockup's page and takes pictures: node docs/approvals/053-roads/mockup/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('roads.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
await Promise.all([['light', 1280, 1000, false], ['dark', 1280, 1000, true], ['phone', 390, 844, false]].map(async ([name, width, height, dark]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 }); await p.click('#pause'); await p.click('#again');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is too wide`);
  const state = () => p.evaluate(() => state().roads), skip = async (s) => { await p.click('#pause'); await p.evaluate((n) => skip(n), s); await p.click('#pause'); };
  const shot = async (what) => { await p.waitForTimeout(900); await p.locator('#stage').screenshot({ path: `${out}/${name}-${what}.png` }); };
  await skip(12); await shot('start'); await p.evaluate(() => goTo(1, 2.6)); await shot('front');
  await skip(14); await p.evaluate(() => goTo(0, 2.6)); await shot('paving');
  await p.click('[data-view=Regional]'); await shot('regional'); await p.click('[data-view=Strategic]'); await shot('strategic');
  await p.screenshot({ path: `${out}/${name}-page.png`, fullPage: true });
  if (name === 'light') {
    await skip(30); const done = await state(); assert.ok(done.every((r) => r.laid === r.length && !r.planned && !r.paving)); assert.equal(done[0].paved, done[0].length); assert.deepEqual(done.map((r) => r.bridges), [0, 1, 0]);
    await p.click('[data-view=Close]'); await shot('done'); await p.click('#cut'); await p.waitForTimeout(1800); assert.equal((await state())[2].strength, 0); await shot('cut'); await p.click('#cut'); await p.waitForTimeout(1800); assert.equal((await state())[2].strength, 1);
    for (const id of ['#fast', '#dark', '#again', '[data-view=Nearest]']) await p.click(id); await p.waitForTimeout(300); assert.equal((await state())[0].paved, 0);
  }
  assert.deepEqual(faults, []); await p.close(); console.log(name, 'without faults');
}));
await browser.close();
