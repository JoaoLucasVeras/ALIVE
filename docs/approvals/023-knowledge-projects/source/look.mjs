// Tries both pages in a browser and takes the report's pictures: node docs/approvals/023-knowledge-projects/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = (path) => new URL(path, import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url));
const browser = await chromium.launch();
const IDS = ['house_of_tablets', 'great_academy', 'great_library', 'great_observatory', 'great_exhibition', 'world_knowledge_project'];
const open = async (url, { width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.evaluate(() => document.fonts.ready); return p;
};
const play = async (options) => { const p = await open(at('../play.html'), options); await p.evaluate(() => page.freeze()); return p; };
const days = (p, n) => p.evaluate((k) => page.days(k), n), era = (p, id) => p.click(`#eras [data-id=${id}]`);
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await play({ width, height });
  for (const id of IDS) {
    await era(p, id); assert.equal(await p.evaluate(() => page.step), 0);
    await p.click('#play'); await days(p, 30); const half = await p.evaluate(() => page.step); assert.ok(half >= 9 && half <= 10, `${id} ${half}`);
    await days(p, 40); assert.equal(await p.evaluate(() => page.work.days), 60); assert.equal(await p.evaluate(() => page.step), 20);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('aside, aside *')].every((e) => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline')), `${width} ${id}`);
  }
  await p.click('#view'); assert.equal(await p.locator('#all button').count(), 6); await p.click('#all [data-id=great_academy]'); assert.equal(await p.innerText('#name'), 'Great Academy'); assert.ok(await p.isHidden('#all'));
  assert.deepEqual(p.faults, []);
}));
console.log('6 projects at 5 sizes, no errors and nothing cut off');
{ const p = await play(); await era(p, 'great_library'); await p.click('[data-goal=yes]'); await p.click('#play'); await days(p, 20); await p.click('[data-out=glass]'); await days(p, 15); assert.match(await p.innerText('#state'), /waiting for glass/);
  await p.click('[data-out=glass]'); await days(p, 200); assert.equal(await p.evaluate(() => page.work.days), 75); assert.match(await p.innerText('#state'), /win by Knowledge/);
  await p.click('#play'); await p.click('[data-goal=no]'); await p.click('#play'); await days(p, 99); assert.match(await p.innerText('#state'), /50% fewer/); assert.doesNotMatch(await p.innerText('#state'), /win/);
  await p.click('#play'); await p.click('#play'); await days(p, 20); await p.click('#lose'); assert.match(await p.innerText('#state'), /Ashvale is lost/); assert.equal(await p.evaluate(() => page.step), 0);
  await p.focus('#eras [data-id=great_library]'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); assert.equal(await p.innerText('#name'), 'Great Observatory'); assert.equal(await p.evaluate(() => document.activeElement.dataset.id), 'great_observatory'); console.log('running out, losing the place, the reward and the keyboard work'); }
// The setup screens are mockup 0.4, except for the line about the great project.
{ const pages = await Promise.all(['../setup.html', '../../../archive/mockups/ALIVE-mockup-0.4.html'].map((u) => open(at(u)))), form = async (p) => { await p.addStyleTag({ content: 'canvas{visibility:hidden}*{transition:none!important;animation:none!important}' }); await p.waitForTimeout(300); return p.locator('.setup').screenshot(); }; // without the moving land behind them
  const [a, b] = await Promise.all(pages.map(form)); assert.ok(a.equals(b), 'the first screen is the same');
  for (const p of pages) await p.click('.setup .btn.main');
  const text = await Promise.all(pages.map((p) => p.innerText('#winForm'))); assert.equal(text[0].replace('Finish the Great Library', '#'), text[1].replace('Finish the Medieval great project', '#'));
  const p = pages[0], seen = []; const more = p.locator('[data-key=era][data-by="1"]'), less = p.locator('[data-key=era][data-by="-1"]');
  for (let i = 0; i < 5; i++) await less.click({ force: true }); for (let i = 0; i < 6; i++) { seen.push(`${await p.innerText('#out-era')}: ${(await p.innerText('#winForm')).match(/Finish the (.*)/)[1]}`); await more.click({ force: true }); }
  assert.equal(new Set(seen).size, 6); console.log(seen.join(' | ')); for (const x of pages) assert.deepEqual(x.faults, []);
  for (const width of [320, 390]) { const q = await open(at('../setup.html'), { width, height: 740 }); await q.click('.setup .btn.main'); for (let i = 0; i < 6; i++) await q.locator('[data-key=era][data-by="1"]').click({ force: true }); assert.ok(await q.evaluate(() => { const f = document.querySelector('.setup .areas'); return f.scrollWidth <= f.clientWidth; }), `setup ${width}`); } }
const shot = async (name, options, act, url) => { const p = url ? await open(at(url), { scale: 2, ...options }) : await play({ scale: 2, ...options }); await act(p); await p.evaluate(() => document.activeElement.blur()); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 82, type: 'jpeg' }); };
const work = (id, n) => async (p) => { await era(p, id); await p.click('#play'); await days(p, n); };
await Promise.all([
  shot('six', {}, (p) => p.click('#view')), shot('half', {}, work('great_library', 33)), shot('bronze', {}, work('house_of_tablets', 60)), shot('modern', {}, work('world_knowledge_project', 60)),
  shot('waits', {}, async (p) => { await work('great_exhibition', 25)(p); await p.click('[data-out=steel_beams]'); await days(p, 12); }),
  shot('dark', { dark: true }, work('great_observatory', 60)), shot('phone', { width: 390, height: 844 }, work('great_academy', 40)),
  shot('setup', {}, async (p) => { await p.click('.setup .btn.main'); await p.locator('[data-key=era][data-by="1"]').click(); await p.waitForTimeout(400); }, '../setup.html'),
]);
await browser.close();
