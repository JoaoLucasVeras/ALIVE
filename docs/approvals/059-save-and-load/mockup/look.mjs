// Tries the mockup's page and takes pictures: node docs/approvals/059-save-and-load/mockup/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('saves.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
await Promise.all([['light', 1280, 1000], ['dark', 1280, 1000], ['phone', 390, 844], ['phonedark', 390, 844], ['narrow', 320, 640], ['tablet', 820, 1000]].map(async ([name, width, height]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: name.includes('dark') ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.evaluate(() => document.fonts.ready);
  for (const view of ['game', 'saves', 'back', 'refused', 'full', 'broke']) {
    await p.click(`[data-view=${view}]`); await p.waitForTimeout(250);
    const wide = await p.evaluate(() => [...document.querySelectorAll('#layer *')].filter((e) => { const r = e.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return r.width && (r.right > s.right + 1 || r.left < s.left - 1); }).map((e) => e.className || e.tagName));
    if (wide.length || await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) faults.push(`${view} ${name} too wide ${wide}`);
    if (view === 'refused') await p.evaluate(() => { const e = document.querySelector('.list'); e.scrollTop = e.scrollHeight; });
    await p.locator('#stage').screenshot({ path: `${out}/${name}-${view}.png` });
  }
  const text = () => p.locator('#stage').innerText();
  // Save with a name, ask before deleting, load, and go on after coming back.
  await p.click('[data-view=game]'); await p.click('.toSaves'); await p.fill('#saveName', 'My test'); await p.click('.now .btn'); assert.match(await p.locator('.save').first().innerText(), /My test[\s\S]*Year 8 · Winter 6/);
  const count = await p.locator('.save').count(); await p.locator('.save').first().getByLabel(/^Delete/).click(); await p.locator('#stage').screenshot({ path: `${out}/${name}-ask.png` }); await p.getByText('Keep', { exact: true }).click(); assert.equal(await p.locator('.save').count(), count);
  await p.locator('.save').first().getByLabel(/^Delete/).click(); await p.locator('.ask .danger').click(); assert.equal(await p.locator('.save').count(), count - 1);
  await p.getByLabel(/^Load Year 3, Spring/).click(); assert.match(await text(), /Year 3 · Spring/);
  await p.click('.toSaves'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.saves').count(), 0);
  await p.click('[data-view=back]'); await p.getByText(/Saved games \(/).click(); assert.equal(await p.locator('.now').count(), 0); await p.locator('#stage').screenshot({ path: `${out}/${name}-before.png` }); await p.locator('.saves .close').click(); await p.getByText('Go on', { exact: true }).click(); assert.match(await text(), /Year 8 · Autumn/);
  assert.deepEqual(faults, []); await p.close();
}));
await browser.close(); console.log('all good');
