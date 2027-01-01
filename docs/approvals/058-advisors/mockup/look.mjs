// Tries the mockup's page and takes pictures: node docs/approvals/058-advisors/mockup/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('advisors.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
await Promise.all([['light', 1280, 1000], ['dark', 1280, 1000], ['phone', 390, 844], ['narrow', 320, 640], ['tablet', 900, 1000], ['low', 1280, 700]].map(async ([name, width, height]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: name === 'dark' ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.evaluate(() => document.fonts.ready);
  for (const state of ['start', 'normal', 'urgent', 'two', 'over', 'later']) {
    await p.click(`[data-state=${state}]`); await p.waitForTimeout(800); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${state} ${name} is too wide`);
    const cut = await p.evaluate(() => [...document.querySelectorAll('#advisors *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent)); assert.deepEqual(cut, [], `${state} ${name}`);
    const boxes = await p.evaluate(() => ['guidance', 'advisors', 'stage'].map((id) => { const { top, bottom, height } = document.getElementById(id).getBoundingClientRect(); return { top, bottom, height }; }));
    if (boxes[0].height) assert.ok(boxes[0].bottom < boxes[1].top, `${state} ${name} overlaps`); console.log(name, state, 'guidance', Math.round(boxes[0].height), 'advisors', Math.round(boxes[1].height));
    await p.locator('#stage').screenshot({ path: `${out}/${name}-${state}.png` });
  }
  // A click takes the map to the place, and the lines fold.
  await p.click('[data-state=normal]'); await p.waitForTimeout(800); const at = () => p.evaluate(() => document.getElementById('map').style.transform), before = await at(); await p.locator('.feed [data-place]').first().click(); assert.notEqual(await at(), before);
  const folded = await p.locator('#lines').isHidden(); await p.click('#fold'); assert.equal(await p.locator('#lines').isHidden(), !folded); assert.equal(await p.evaluate(() => document.activeElement.id), 'fold'); await p.waitForTimeout(800); await p.locator('#stage').screenshot({ path: `${out}/${name}-folded.png` }); await p.click('#fold');
  if (width <= 860) { await p.click('#orders'); await p.waitForTimeout(200); await p.locator('#stage').screenshot({ path: `${out}/${name}-orders.png` }); }
  assert.deepEqual(faults, []); await p.close();
}));
await browser.close();
