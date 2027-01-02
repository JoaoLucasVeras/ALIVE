// Tries the mockup's page and takes pictures: node docs/approvals/066-villages-on-their-land/mockup/look.mjs <folder> [light|dark|phone]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('empty-land.html', import.meta.url).href, [, , out = '.', only] = process.argv, browser = await chromium.launch();
await Promise.all([['light', 1280, 1000], ['dark', 1280, 1000], ['phone', 390, 844]].filter(([name]) => !only || only === name).map(async ([name, width, height]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: name === 'dark' ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 }).catch(() => { throw new Error(faults.join('\n')); }); console.log(name, await p.evaluate(() => state()));
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is too wide`);
  const shot = async (what, when, look, zoom) => { await p.evaluate(([w, l, z]) => { choose(w, l); if (z) go(z); skip(2); }, [when, look, zoom]); await p.waitForFunction(() => !state().busy, null, { timeout: 30_000 }); await p.waitForTimeout(500); await p.locator('#stage').screenshot({ path: `${out}/${name}-${what}.png` }); };
  await shot('left', 'empty', 1); await shot('ruin', 'empty', 2);
  if (name === 'light') { await shot('before', 'before', 1); await shot('nearest', 'empty', 1, 2.7); await shot('nearest-ruin', 'empty', 2, 2.7); await shot('middle', 'empty', 1, 0.9); await p.click('[data-season=winter]'); await shot('winter', 'empty', 1, 1.7); }
  // Every button, and people who leave and come back while you watch.
  if (name === 'phone') { for (const look of ['1', '2']) for (const when of ['before', 'empty', 'back']) { await p.click(`[data-look="${look}"]`); await p.click(`[data-when=${when}]`); assert.deepEqual(await p.evaluate(() => [String(state().look), state().when]), [look, when]); } for (const b of ['[data-season=winter]', '[data-season=summer]', '#dark', '#dark']) await p.click(b); }
  await p.screenshot({ path: `${out}/${name}-page.png`, fullPage: true }); assert.deepEqual(faults, []); await p.close();
}));
await browser.close();
