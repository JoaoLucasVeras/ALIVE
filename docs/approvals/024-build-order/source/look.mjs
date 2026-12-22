// Tries the page in a browser, then takes the report's pictures: node docs/approvals/024-build-order/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1440, height = 860, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.evaluate(() => document.fonts.ready); return p;
};
const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('header, section, aside, .v, .t')].every((e) => !e.offsetParent || e.scrollWidth <= e.clientWidth + 1));
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }), small = width <= 860;
  assert.ok(await fits(p), `${width} at the start`);
  assert.equal(await p.locator('#now .t').count(), 133); assert.equal(await p.locator('#old .t').count(), 94);
  // Every step opens, and shows its own name, steps and test.
  const wrong = await p.evaluate(() => DATA.tasks.filter((t) => { choose(t.id, 'none'); const text = document.getElementById('more').textContent; const aside = document.querySelector('aside'); return !text.includes(t.name) || !text.includes(t.done.slice(1)) || text.includes('undefined') || aside.scrollWidth > aside.clientWidth + 1; }).map((t) => t.id));
  assert.deepEqual(wrong, [], String(width));
  if (small) { await p.click('#shut'); await p.click('#cols [data-col=old]'); assert.ok(await p.isVisible('#old')); assert.ok(await p.isHidden('#now')); await p.click('#cols [data-col=now]'); }
  for (const key of ['fresh', 'moved', 'mockup', 'decide', 'all']) {
    await p.click(`#show [data-show=${key}]`);
    const [lit, said] = await p.evaluate((k) => [document.querySelectorAll('#now .t:not(.dim)').length, Number(document.querySelector(`#show [data-show=${k}]`).textContent.match(/\d+/)[0])], key);
    assert.equal(lit, said, `${width} ${key}`);
  }
  assert.ok(await fits(p), `${width} at the end`); assert.deepEqual(p.faults, []);
}));
{ const p = await open(); await p.focus('#now [data-id=A46]'); await p.keyboard.press('Enter'); assert.equal(await p.innerText('#more h2'), 'War'); await p.click('#old [data-id=B20]'); assert.equal(await p.locator('.t.on').count(), 2); }
console.log('133 steps opened at 5 sizes, filters and keyboard work, nothing cut off');
const shot = async (name, options, act = () => {}) => { const p = await open({ scale: 2, ...options }); await act(p); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 82, type: 'jpeg' }); };
await Promise.all([
  shot('both', {}, (p) => p.click('#now [data-id=A22]')), shot('war', {}, (p) => p.click('#now [data-id=A46]')),
  shot('mockups', {}, async (p) => { await p.click('#show [data-show=mockup]'); await p.click('#now [data-id=B15]'); }), shot('dark', { dark: true }, async (p) => { await p.click('#show [data-show=fresh]'); await p.click('#now [data-id=A49]'); }),
  shot('phone', { width: 390, height: 844 }, (p) => p.evaluate(() => { document.getElementById('now').scrollTop = 900; })),
]);
await browser.close();
