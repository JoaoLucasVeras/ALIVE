// Tries the page in a browser and takes the report's pictures: node docs/approvals/068-scouts/source/look.mjs [part]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = (p, name, clip) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82, clip });
const open = async ({ world = '12', width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(100_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text()));
  await p.goto(url); await p.evaluate((n) => begin(n), world); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); await p.waitForTimeout(900);
  p.inside = p.frames().find((f) => f !== p.mainFrame()); p.list = () => p.locator('#why').textContent(); p.says = () => p.game.locator('#advisors').innerText();
  p.day = async () => Number((await p.list()).match(/Day (\d+)/)[1]);
  p.skip = async () => { await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction(() => out); };
  p.pace = (n) => p.evaluate((x) => set(x), n); p.chase = (on) => p.evaluate((x) => chase(x), on);
  p.bare = async () => { await p.addStyleTag({ content: 'form,#why{display:none!important}' }); await p.waitForTimeout(600); };
  p.until = async (when, what) => { for (const end = Date.now() + 90_000; !when.test(await what()); await p.waitForTimeout(60)) assert.ok(Date.now() < end, `${when}: ${await what()}`); };
  p.till = async (day) => { while ((await p.day()) < day) await p.waitForTimeout(40); };
  p.clock = (n) => p.game.locator('.clock .seg button').nth(n).evaluate((b) => b.click());
  p.priority = (n) => p.game.getByRole('group', { name: 'Exploration focus' }).locator('button').nth(n).evaluate((b) => b.click());
  /** Further away, to see more land. */
  p.out = async (times) => { for (let i = 0; i < times; i++) { await p.game.locator('#game').press('-'); await p.waitForTimeout(150); } await p.waitForTimeout(500); };
  /** Where the scout is on the screen. */
  p.scout = async () => { const at = await p.inside.evaluate(() => CAMERA.toScreen(SCOUT.x, SCOUT.y)), box = await p.locator('#frame').boundingBox(); return { x: box.x + at.x, y: box.y + at.y }; };
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); };
const part = process.argv[2], parts = {
  // The same land before, during and after a trip.
  story: async () => {
    const p = await open({ scale: 2 }); await p.bare(); await p.out(5); await p.inside.evaluate(() => CAMERA.lookAt(CAMERA.x - 90 / CAMERA.zoom, CAMERA.y - 190 / CAMERA.zoom)); await p.skip(); await p.clock(0); await p.waitForTimeout(400); await shot(p, 'before'); await p.clock(1); await p.pace(4);
    await p.till(34); await p.clock(0); await p.waitForTimeout(600); await shot(p, 'during'); await p.clock(1); await p.until(/Away for/, p.list); await p.pace(1); await p.until(/scout is back/, p.says);
    await p.clock(0); await p.waitForTimeout(600); await shot(p, 'after'); console.log(await p.list(), (await p.says()).replaceAll('\n', ' ')); await done(p, 'before, during and after');
  },
  // Close by, and at the same size as the approved people with packs of report 054.
  near: async () => {
    const p = await open({ scale: 2 }); await p.skip(); await p.chase(true); await p.till(29); await p.clock(0); await p.waitForTimeout(700); await shot(p, 'out'); await done(p, 'a scout out in the land');
    const q = await open({ scale: 1.5 }); await q.skip(); await q.chase(true); await q.till(23); await q.clock(0); await q.waitForTimeout(500); await q.out(1); const { x, y } = await q.scout(); console.log(await q.inside.evaluate(() => [CAMERA.level, CAMERA.zoom])); await q.bare(); const s = await q.scout(); await shot(q, 'scout', { x: s.x - 80, y: s.y - 50, width: 160, height: 100 }); await done(q, `a scout at ${x}, ${y}`);
  },
  low: async () => { const p = await open(); await p.priority(0); await p.until(/Exploration is Low/, p.list); await p.pace(20); await p.till(130); assert.match(await p.list(), /Nobody has left/); await done(p, 'Low: nobody in 130 days'); },
  high: async () => { const p = await open(); await p.priority(2); await p.until(/Exploration is High/, p.list); await p.pace(20); await p.until(/because Exploration is High/, p.list); await p.till(150); await done(p, `High: ${await p.list()}`); },
  ...Object.fromEntries([['forest', '13'], ['hills', '6']].map(([name, world]) => [name, async () => { const p = await open({ world }); await p.skip(); await p.pace(10); await p.until(/Away for/, p.list); await done(p, `${name}: ${await p.list()}`); }])),
  ...Object.fromEntries([[320, 640], [390, 844], [900, 700], [1920, 1080]].map(([width, height]) => [`w${width}`, async () => {
    const p = await open({ width, height, dark: width === 1920, scale: width === 390 ? 2 : 1 }); await p.skip(); await p.chase(true); await p.till(width === 1920 ? 30 : 26); await p.clock(0); await p.bare();
    const r = await p.inside.evaluate(() => document.documentElement.scrollWidth <= innerWidth); assert.ok(r && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`);
    if (width === 390) await shot(p, 'phone'); if (width === 1920) await shot(p, 'dark'); await done(p, `${width} wide`);
  }])),
};
assert.ok(!part || parts[part], `no part ${part}`);
for (const [name, run] of Object.entries(parts)) if (!part || part === name) await run();
await browser.close();
