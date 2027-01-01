// Tries the mockup's page and takes pictures: node docs/approvals/052-settlement-layouts/mockup-going-up/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('going-up.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
await Promise.all([['light', 1280, 1000, false], ['dark', 1280, 1000, true], ['phone', 390, 844, false]].map(async ([name, width, height, dark]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is too wide`);
  for (const at of name === 'light' ? [6, 9, 14, 20] : [16]) { await p.evaluate((s) => skip(s), at); await p.click('#pause'); await p.waitForTimeout(300); await p.locator('#stage').screenshot({ path: `${out}/${name}-${at}.png` }); await p.click('#pause'); }
  await p.screenshot({ path: `${out}/${name}-page.png`, fullPage: true });
  if (name === 'light') { await p.evaluate(() => skip(40)); console.log(await p.evaluate(() => state())); await p.click('#again'); assert.ok((await p.evaluate(() => state())).stood <= 1); for (const id of ['#fast', '#dark', '[data-view=Regional]', '[data-view=Close]']) await p.click(id); await p.waitForTimeout(300); }
  assert.deepEqual(faults, []); await p.close(); console.log(name, 'without faults');
}));
await browser.close();
