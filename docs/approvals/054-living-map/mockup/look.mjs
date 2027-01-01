// Tries the mockup's page and takes pictures: node docs/approvals/054-living-map/mockup/look.mjs <folder>
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('living.html', import.meta.url).href, out = process.argv[2] ?? '.', browser = await chromium.launch();
await Promise.all([['light', 1280, 1000], ['dark', 1280, 1000], ['phone', 390, 844]].map(async ([name, width, height]) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: name === 'dark' ? 'dark' : 'light' }), faults = []; p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 }); await p.click('#pause');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is too wide`);
  const first = await p.evaluate(() => state()); assert.deepEqual(first.lost, []);
  // As many people on the map as the table says, and nobody twice. Carriers are counted on the roads.
  const check = (s) => { s.counts.forEach((c, i) => assert.equal(s.places[i].length, c.reduce((n, { key, drawn }) => n + (key === 'haul' ? 0 : drawn), 0))); assert.equal(s.carriers, s.counts.flat().filter(({ key }) => key === 'haul').reduce((n, { drawn }) => n + drawn, 0)); }; check(first);
  if (name === 'light') {
    for (const many of [14, 30, 31, 180]) { const s = await p.evaluate((n) => { const e = document.getElementById('people'); e.value = n; e.dispatchEvent(new Event('input')); return state(); }, many), sum = (key) => s.counts[1].reduce((n, c) => n + c[key], 0); check(s); assert.equal(sum('real'), many); assert.equal(sum('drawn'), many <= 30 ? many : Math.min(60, 30 + Math.round((many - 30) / 5))); assert.ok(s.counts[1].every(({ drawn }) => drawn > 0)); }
    await p.evaluate(() => { const e = document.getElementById('people'); e.value = 80; e.dispatchEvent(new Event('input')); });
  }
  if (name === 'dark') {
    // A minute of walking: nobody is in the river, and nobody jumps.
    const walk = await p.evaluate(() => { let wet = 0, far = 0, old = state().places; document.getElementById('pause').click(); for (let i = 0; i < 600; i++) { skip(0.1); const now = state(); wet += now.wet.length; now.places.forEach((c, h) => c.forEach((at, k) => { far = Math.max(far, Math.hypot(at.x - old[h][k].x, at.y - old[h][k].y)); })); old = now.places; } document.getElementById('pause').click(); return { wet, far }; });
    assert.equal(walk.wet, 0); assert.ok(walk.far < 6.5, `somebody jumps ${walk.far}`); console.log('one step of a season takes', Math.round(await p.evaluate(() => changeTakes())), 'ms here');
  }
  const shot = async (what, season, home, zoom) => { await p.evaluate(([s, h, z]) => { goHome(h, z); document.getElementById(s).click(); }, [season, home, zoom]); await p.waitForFunction(() => state().along === 1, null, { timeout: 30_000 }); await p.click('#pause'); await p.evaluate(() => skip(1.2)); await p.click('#pause'); await p.locator('#stage').screenshot({ path: `${out}/${name}-${what}.png` }); };
  await shot('spring', 'Spring', 0, 2.3); await shot('winter', 'Winter', 1, 2);
  if (name === 'light') { await shot('summer', 'Summer', 1, 2.3); await shot('hills', 'Autumn', 2, 1.6); await p.click('#wheel'); await shot('regional', 'Autumn', 1, 0.95); await shot('carts', 'Autumn', 0, 2); }
  await p.screenshot({ path: `${out}/${name}-page.png`, fullPage: true }); assert.deepEqual(faults, []); await p.close(); console.log(name, 'without faults');
}));
await browser.close();
