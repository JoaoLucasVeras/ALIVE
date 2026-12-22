// Tries the tech tree in a browser and takes its pictures: node docs/approvals/021-seven-eras/source/tree-look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const PAGE = new URL('../../../design/tech_tree_graph.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url));
const browser = await chromium.launch();
const open = async ({ width = 1440, height = 860, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(PAGE); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); return p;
};
const p = await open();
assert.equal(await p.locator('#nodes .n').count(), 76); assert.equal(await p.locator('#mini rect.Land, #mini rect.Craft, #mini rect.Society').count(), 76); assert.equal(await p.locator('.n.sea').count(), 3);
assert.deepEqual(await p.locator('#eras button').allInnerTexts(), ['Stone', 'Bronze', 'Iron', 'Medieval', 'Renaissance', 'Industrial', 'Modern']);
const overlaps = await p.evaluate(() => { const b = [...document.querySelectorAll('#nodes .n rect')].map((e) => e.getBoundingClientRect()); return b.flatMap((a, i) => b.slice(i + 1).filter((c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom)).length; });
assert.equal(overlaps, 0);
const long = await p.evaluate(() => [...document.querySelectorAll('#nodes .n')].filter((n) => n.querySelector('text').getBBox().width > (n.classList.contains('sea') ? 148 : 160)).map((n) => n.textContent)); assert.deepEqual(long, []);
for (const id of await p.locator('#nodes .n').evaluateAll((all) => all.map((n) => n.dataset.id))) { await p.focus(`[data-id=${id}]`); await p.keyboard.press('Enter'); assert.equal((await p.innerText('#panel h2')).replace('★ ', ''), await p.getAttribute(`[data-id=${id}]`, 'aria-label')); }
for (const era of ['Stone', 'Modern']) { await p.click(`#eras button:text-is("${era}")`); const r = await p.evaluate((n) => { const t = [...document.querySelectorAll('.era-name')].find((e) => e.textContent === n).getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return t.left >= s.left && t.right <= s.right; }, era); assert.ok(r, era); }
const m = await p.locator('#mini').boundingBox(); await p.mouse.click(m.x + 60, m.y + m.height / 2); assert.ok(await p.evaluate(() => document.querySelector('#here').getAttribute('x') < 400));
await p.fill('#search', 'railways'); await p.keyboard.press('Enter'); assert.equal(await p.innerText('#panel h2'), 'Railways');
const s = await p.locator('#stage').boundingBox(); await p.mouse.click(s.x + 5, s.y + 3); assert.equal(await p.innerText('#panel h2'), 'All seven eras');
assert.deepEqual(p.faults, []); console.log('all 76 technologies open, none overlap, every way to move works');
for (const width of [320, 390, 768, 1024, 1920]) { const q = await open({ width, height: 844 }); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); assert.deepEqual(q.faults, []); }
const shot = async (name, options, act) => { const q = await open({ scale: 2, ...options }); await act(q); await q.evaluate(() => document.activeElement.blur()); await q.screenshot({ path: `${out}/${name}.jpg`, quality: 82, type: 'jpeg' }); };
await Promise.all([shot('tree', {}, async () => {}), shot('tree-path', {}, async (q) => { await q.fill('#search', 'electricity'); await q.keyboard.press('Enter'); }), shot('tree-dark', { dark: true }, async () => {}), shot('tree-phone', { width: 390, height: 844 }, async () => {})]);
await browser.close();
