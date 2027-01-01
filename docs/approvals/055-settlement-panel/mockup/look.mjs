// Tries the mockup's page and takes pictures: node docs/approvals/055-settlement-panel/mockup/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('panel.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
await Promise.all([['light', 1280, 1000], ['dark', 1280, 1000], ['phone', 390, 844]].map(async ([name, width, height]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: name === 'dark' ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.evaluate(() => document.fonts.ready);
  for (const place of ['village', 'almost', 'waiting', 'camp', 'hungry', 'today', 'rival']) {
    await p.click(`[data-place=${place}]`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${place} ${name} is too wide`);
    const cut = await p.evaluate(() => [...document.querySelectorAll('#settlement *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent)); assert.deepEqual(cut, [], `${place} ${name}`);
    console.log(name, place, await p.evaluate(() => { const e = document.getElementById('settlement'); return `${e.scrollHeight} high, shows ${e.clientHeight}`; }));
    await p.locator('#stage').screenshot({ path: `${out}/${name}-${place}.png` });
  }
  await p.click('[data-place=village]'); await p.screenshot({ path: `${out}/${name}-page.png`, fullPage: true }); assert.deepEqual(faults, []); await p.close();
}));
await browser.close();
