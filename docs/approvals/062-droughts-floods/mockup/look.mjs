// Tries the mockup's page and takes pictures: node docs/approvals/062-droughts-floods/mockup/look.mjs <folder> [light|dark|phone]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('hard-years.html', import.meta.url).href, [, , out = '.', only] = process.argv, browser = await chromium.launch();
for (const [name, width, height] of [['light', 1280, 1000], ['dark', 1280, 1000], ['phone', 390, 844]]) {
  if (only && only !== name) continue;
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: name === 'dark' ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 }).catch(() => { throw new Error(faults.join('\n')); }); console.log(name, await p.evaluate(() => state()));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is too wide`);
  const shot = async (what, kind, at, zoom) => { await p.evaluate(([k, a, z]) => { choose(k, a); go(z); skip(2); }, [kind, at, zoom]); await p.waitForFunction(() => !state().busy, null, { timeout: 30_000 }); await p.waitForTimeout(200); await p.locator('#stage').screenshot({ path: `${out}/${name}-${what}.png` }); };
  await shot('drought', 'drought', 'worst', name === 'phone' ? 1.1 : 1.45); await shot('flood', 'flood', 'worst', name === 'phone' ? 1.1 : 1.45);
  if (name === 'light') { await shot('before', 'flood', 'before', 1.45); await shot('warning', 'flood', 'warning', 1.45); await shot('soil', 'flood', 'after', 1.45); await shot('drought-warning', 'drought', 'warning', 1.45); await shot('drought-far', 'drought', 'worst', 0.5); await shot('flood-far', 'flood', 'worst', 0.5); await shot('drought-middle', 'drought', 'worst', 0.9); await shot('flood-middle', 'flood', 'worst', 0.9); }
  // The buttons and the slider, and a few days of playing.
  if (name === 'phone') {
    for (const kind of ['drought', 'flood']) for (const at of ['before', 'warning', 'worst', 'after']) { await p.click(`[data-kind=${kind}]`); await p.click(`[data-at=${at}]`); const now = await p.evaluate(() => [state().kind, document.querySelector('[data-at][aria-pressed=true]').dataset.at, document.querySelectorAll('.msg').length]); assert.deepEqual(now, [kind, at, { before: 0, warning: 1, worst: 2, after: 3 }[at]]); }
    await p.click('[data-at=before]'); await p.click('#play'); const from = await p.evaluate(() => state().day); await p.waitForFunction((d) => state().day > d + 1, from, { timeout: 30_000 }); await p.click('#play'); const still = await p.evaluate(() => state().day); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => state().day), still);
    await p.click('#dark'); await p.click('#dark'); await p.locator('#day').fill('3'); assert.equal(await p.evaluate(() => state().day), 3);
  }
  await p.screenshot({ path: `${out}/${name}-page.png`, fullPage: true }); assert.deepEqual(faults, []); await p.close();
}
await browser.close();
