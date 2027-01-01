// Tries the mockup's page and takes pictures: node docs/approvals/057-guidance-panel/mockup/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('guidance.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
await Promise.all([['light', 1280, 1000], ['dark', 1280, 1000], ['phone', 390, 844]].map(async ([name, width, height]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: name === 'dark' ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.evaluate(() => document.fonts.ready); const text = () => p.locator('#guidance').innerText();
  for (const state of ['first', 'changed', 'halfway', 'several', 'priority', 'later']) {
    await p.click(`[data-state=${state}]`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${state} ${name} is too wide`);
    const cut = await p.evaluate(() => [...document.querySelectorAll('#guidance *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent)); assert.deepEqual(cut, [], `${state} ${name}`);
    console.log(name, state, await p.evaluate(() => { const e = document.getElementById('guidance'); return `${e.scrollHeight} high, shows ${e.clientHeight}`; })); await p.locator('#stage').screenshot({ path: `${out}/${name}-${state}.png` });
  }
  // A change settles in over 15 days, says so for three more, and goes away.
  await p.click('[data-state=first]'); await p.selectOption('[data-life=work]', '2'); assert.match(await text(), /Starts next morning/); await p.click('#next'); assert.match(await text(), /14 days left/);
  for (let i = 0; i < 14; i++) await p.click('#next'); assert.match(await text(), /Settled in/); for (let i = 0; i < 3; i++) await p.click('#next'); assert.doesNotMatch(await text(), /Settled in/);
  // Turning back on the same day leaves nothing to say, and a third High is refused.
  await p.selectOption('[data-life=food]', '0'); await p.selectOption('[data-life=food]', '1'); assert.equal(await p.locator('.answer').count(), 0);
  for (const area of ['trade', 'culture', 'expansion']) await p.click(`[data-focus=${area}][data-level=high]`); assert.match(await text(), /already High/);
  await p.selectOption('[data-life=learning]', '2'); assert.equal(await p.locator('.answer').count(), 0);
  await p.click('[data-state=halfway]'); await p.screenshot({ path: `${out}/${name}-page.png`, fullPage: true }); assert.deepEqual(faults, []); await p.close();
}));
await browser.close();
