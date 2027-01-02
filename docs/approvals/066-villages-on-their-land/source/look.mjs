// Tries the page in a browser and takes the report's pictures: node docs/approvals/066-villages-on-their-land/source/look.mjs [parts]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ world = 12, width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(150_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text()));
  await p.goto(url); await p.evaluate((n) => begin(n), world); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); await p.waitForTimeout(700);
  p.inside = p.frames().find((f) => f !== p.mainFrame()); p.panel = () => p.game.locator('#settlement').textContent();
  p.more = (n) => p.waitForFunction((to) => people > to, n); p.press = (id) => p.evaluate((i) => document.getElementById(i).click(), id); p.pace = (n) => p.evaluate((f) => set(f), n);
  p.look = (zoom) => p.inside.evaluate((z) => { CAMERA.stopZoom(); CAMERA.zoomTo(z); }, zoom);
  p.bare = () => p.addStyleTag({ content: 'form{display:none!important}' });
  p.shot = async (name, zoom) => { await p.pace(1); if (zoom) await p.look(zoom); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 }); };
  p.famine = async () => { await p.press('famine'); await p.pace(4); await p.waitForFunction(() => people <= 90); await p.pace(1); assert.match(await p.panel(), /1 region stands empty/); await p.draw(15); };
  // The drawing is slower in this browser than on a real screen, so it catches up here.
  p.draw = (seconds) => p.inside.evaluate((s) => { for (let i = 0; i < s * 20; i++) MAP.animate(0.05); }, seconds);
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); };
const parts = {
  // From the first day on, to a full village, through a famine and back.
  plains: async () => { const p = await open({ scale: 2 }); await p.bare(); await p.press('skip'); await p.more(100); await p.pace(4); await p.waitForFunction(() => people > 118); await p.shot('spread', 1.5); await p.press('skip'); await p.more(195); await p.shot('full', 1.5); await p.famine(); await p.shot('famine', 1.5); await p.pace(20); await p.more(108); await p.waitForTimeout(1500); assert.doesNotMatch(await p.panel(), /stands empty/); await p.pace(1); await p.draw(15); await p.shot('back', 1.5); await done(p, 'plains'); },
  river: async () => { const p = await open({ world: 2, scale: 2 }); await p.bare(); await p.press('skip'); await p.more(100); await p.press('skip'); await p.more(185); await p.shot('river', 1.7); await p.famine(); await p.shot('river-famine', 1.7); await done(p, 'river'); },
  forest: async () => { const p = await open({ world: 13, scale: 2 }); await p.bare(); await p.press('skip'); await p.more(100); await p.press('skip'); await p.more(185); await p.shot('forest', 1.5); await done(p, 'forest'); },
  ...Object.fromEntries([[320, 640], [390, 844], [1920, 1080]].map(([width, height]) => [`w${width}`, async () => {
    const p = await open({ world: width === 1920 ? 2 : 12, width, height, dark: width === 1920, scale: width === 390 ? 2 : 1 }); await p.bare(); await p.press('skip'); await p.more(100); await p.press('skip'); await p.more(185); await p.famine();
    assert.ok(await p.inside.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} is too wide`);
    if (width === 390) await p.shot('phone', 1.1); if (width === 1920) await p.shot('dark', 2); await done(p, `${width} wide`);
  }])),
};
const wanted = process.argv.slice(2), all = Object.keys(parts).filter((name) => !wanted.length || wanted.includes(name));
// Two at a time, so that each keeps its speed.
await Promise.all([0, 1].map(async () => { for (let name = all.shift(); name; name = all.shift()) await parts[name](); }));
await browser.close();
