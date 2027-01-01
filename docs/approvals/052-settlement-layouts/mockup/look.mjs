// Tries the mockup's page and takes pictures: node docs/approvals/052-settlement-layouts/mockup/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('workshops.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
for (const [name, width, height, dark, view] of [['light', 1280, 1000, false, 'Nearest'], ['regional', 1280, 1000, false, 'Regional'], ['dark', 1280, 1000, true, 'Nearest'], ['phone', 390, 844, false, '']]) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 }).catch(() => faults.push('never ready')); if (view) await p.click(`[data-view=${view}]`); await p.waitForTimeout(1200);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is too wide`);
  await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82, fullPage: name === 'light' || name === 'phone' }); assert.deepEqual(faults, []);
  if (name === 'regional') { await p.click('#dark'); assert.equal(await p.getAttribute('html', 'data-theme'), 'dark'); await p.click('#named'); assert.ok(await p.locator('#names').isHidden()); }
  await p.close(); console.log(name);
}
await browser.close();
