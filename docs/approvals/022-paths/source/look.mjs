// Tries the page in a browser, takes the report's pictures and films it: node docs/approvals/022-paths/source/look.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const PAGE = new URL('../play.html', import.meta.url).href, out = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const browser = await chromium.launch();
const open = async ({ width = 1440, height = 860, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(PAGE); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); return p;
};
const pick = async (p, id) => { await p.focus(`[data-id=${id}]`); await p.keyboard.press('Enter'); await p.click('[data-take]'); };
const SEA = ['horse_riders', 'sea_traders', 'healers_and_scholars', 'merchant_companies', 'railway_nation', 'open_networks'];

await Promise.all([(async () => {
  const p = await open();
  assert.equal(await p.locator('#nodes .n').count(), 88); assert.equal(await p.locator('.n.Paths').count(), 12);
  assert.deepEqual(await p.evaluate(() => { const b = [...document.querySelectorAll('#nodes .n rect')].map((e) => e.getBoundingClientRect()); return b.flatMap((a, i) => b.slice(i + 1).filter((c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom)).length; }), 0);
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.n.Paths')].filter((n) => n.querySelector('text').getBBox().width > 160).map((n) => n.textContent)), []);
  // all 64 nations, by real clicks on the page's own buttons
  const nations = await p.evaluate(() => {
    const click = (s) => document.querySelector(s).click(), seen = new Set(), wrong = [];
    for (let bits = 0; bits < 64; bits++) {
      clear(); document.querySelector('[data-over]')?.click();
      PATHS.crossroads.forEach((c, i) => { const w = PATHS.ways.filter((x) => x.era === c.era)[(bits >> i) & 1]; select(w.id, false); click('[data-take]'); });
      click('[data-home]'); const n = document.querySelectorAll('.n.taken').length, m = document.querySelectorAll('.n.closed').length, rows = document.querySelectorAll('#panel ul li').length;
      if (n !== 6 || m !== 6 || rows !== 9) wrong.push(bits); seen.add(document.getElementById('nation').textContent);
    }
    return [seen.size, wrong];
  });
  assert.deepEqual(nations, [64, []]); console.log('all 64 nations can be picked');
  await p.click('[data-over]'); await pick(p, 'horse_riders'); await p.focus('[data-id=sea_traders]'); await p.keyboard.press('Enter'); assert.match(await p.innerText('#panel'), /120 cheaper thanks to horse riders/);
  await p.focus('[data-id=river_builders]'); await p.keyboard.press('Enter'); assert.match(await p.innerText('#panel'), /240/); await p.click('[data-take]'); assert.equal(await p.locator('.n.taken').count(), 1);
  await p.click('[data-drop]'); assert.equal(await p.locator('.n.taken').count(), 0);
  await p.click('[data-home]'); await pick(p, 'horse_riders'); await p.click('[data-home]'); assert.match(await p.innerText('#panel'), /40% faster/); await p.click('[data-has=horses]'); assert.match(await p.innerText('#panel'), /60% faster with horses/);
  await p.click('[data-cross=modern]'); assert.equal(await p.innerText('#panel h2'), 'Green nation');
  await p.fill('#search', 'printing'); await p.keyboard.press('Enter'); assert.match(await p.innerText('#panel h2'), /Printing/);
  assert.deepEqual(p.faults, []); console.log('prices, land, change, undo, bar and search work');
})(), ...[320, 390, 768, 1024, 1920].map(async (width) => { const p = await open({ width, height: 844 }); await pick(p, 'court_of_arts'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); assert.deepEqual(p.faults, []); })]);

const shot = async (name, options, act) => { const p = await open({ scale: 2, ...options }); await act(p); await p.evaluate(() => document.activeElement.blur()); await p.screenshot({ path: out(`${name}.jpg`), quality: 82, type: 'jpeg' }); };
const nation = async (p) => { for (const id of SEA.slice(0, 4)) await pick(p, id); await p.click('[data-home]'); await p.click('[data-has=horses]'); await p.click('#eras button:nth-child(3)'); };
await Promise.all([shot('start', {}, async () => {}), shot('way', {}, async (p) => { await pick(p, 'horse_riders'); await p.click('[data-cross=iron]'); }), shot('nation', {}, nation), shot('dark', { dark: true }, nation), shot('phone', { width: 390, height: 844 }, nation)]);

const p = await open({ width: 1280, height: 720 }), dir = mkdtempSync(join(tmpdir(), 'clip-'));
await p.addStyleTag({ content: 'header{display:none!important}.app{grid-template-rows:64px minmax(0,1fr)!important}#cap{background:#12221c;color:#fff;font:600 23px/1.3 "Space Grotesk",sans-serif;padding:17px 24px}' });
await p.evaluate(() => { document.querySelector('.app').insertAdjacentHTML('afterbegin', '<div id="cap"></div>'); showEra(1); });
const go = (era) => p.evaluate((e) => showEra(e), era);
const scenes = [
  ['From the Bronze era on, each era has a crossroads.', 4, async () => {}],
  ['Horse riders or river builders? You follow one.', 4, async () => { await pick(p, 'horse_riders'); await go(1); }],
  ['The next way of the same kind is cheaper.', 4, async () => { await p.focus('[data-id=sea_traders]'); await p.keyboard.press('Enter'); await go(2); }],
  ['Or you turn another way, and your path bends.', 4, async () => { await p.click('[data-take]'); await pick(p, 'healers_and_scholars'); await go(2); }],
  ['The land helps: with horses, riders are half again as strong.', 5, async () => { await p.click('[data-home]'); await p.click('[data-has=horses]'); await go(1); }],
  ['Two ways at six crossroads make 64 different nations.', 5, async () => { for (const id of SEA.slice(3)) await pick(p, id); await p.click('[data-home]'); await p.evaluate(() => fitAll()); }],
];
let list = '';
for (const [i, [text, seconds, act]] of scenes.entries()) {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  const path = join(dir, `${i}.png`); await p.screenshot({ path }); list += `file '${path}'\nduration ${seconds}\n${i === scenes.length - 1 ? `file '${path}'\n` : ''}`;
  if (i === 3) await p.screenshot({ path: out('poster.jpg'), type: 'jpeg', quality: 85 });
}
await browser.close(); writeFileSync(join(dir, 'list'), list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list'), '-r', '25', '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out('clip.mp4')]);
console.log('5 sizes, 5 pictures and the clip');
