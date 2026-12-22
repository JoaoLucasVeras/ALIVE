// Tries the page in a browser and takes the report's pictures: node docs/approvals/021-seven-eras/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const PAGE = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url));
const browser = await chromium.launch();
const ERAS = ['stone', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern'];
const open = async ({ width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(PAGE); await p.evaluate(() => document.fonts.ready); return p;
};
const set = (p, key, to) => p.click(`[data-set=${key}][data-to=${to}]`);
let states = 0;
for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]]) {
  const p = await open({ width, height });
  for (const overseas of [true, false]) for (const older of [true, false]) for (const era of ERAS) {
    await set(p, 'overseas', overseas); await set(p, 'olderPrice', older); await p.click(`[data-era=${era}]`);
    assert.equal(await p.getAttribute(`[data-era=${era}]`, 'aria-pressed'), 'true');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} ${era}`);
    const sum = await p.innerText('#sum'); assert.match(sum, new RegExp(older ? (overseas ? '^76 of 76.* 54 of 54' : '^73 of 76.* 53 of 54') : '^(61|59) of 76.* 39 of 54'));
    states++;
  }
  assert.deepEqual(p.faults, []);
}
console.log(`${states} states without errors or anything cut off`);
{ const p = await open(); await p.focus('[data-era=stone]'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); assert.equal(await p.innerText('#era h2'), 'Bronze'); assert.equal(await p.evaluate(() => document.activeElement.dataset.era), 'bronze'); console.log('keyboard works'); }
const shot = async (name, options, act) => { const p = await open({ scale: 2, ...options }); await act(p); await p.evaluate(() => document.activeElement.blur()); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 82, type: 'jpeg' }); };
await shot('renaissance', {}, async (p) => { await set(p, 'overseas', false); });
await shot('stuck', {}, (p) => p.click('[data-era=industrial]'));
await shot('modern', {}, async (p) => { await set(p, 'olderPrice', true); await p.click('[data-era=modern]'); });
await shot('dark', { dark: true }, (p) => p.click('[data-era=industrial]'));
await shot('phone', { width: 390, height: 844 }, (p) => p.click('[data-era=modern]'));
await browser.close();
