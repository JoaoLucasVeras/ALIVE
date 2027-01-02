// Tries the page in a browser and takes the report's pictures: node docs/approvals/064-spreading/source/look.mjs [part]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 });
const open = async ({ world = 12, width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(120_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text()));
  await p.goto(url); await p.evaluate((n) => begin(n), world); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); await p.waitForTimeout(900);
  p.inside = p.frames().find((f) => f !== p.mainFrame()); p.panel = () => p.game.locator('#settlement').innerText(); p.says = () => p.game.locator('#advisors').innerText();
  p.skip = async (n) => { await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction((to) => people > to, n); };
  p.bare = async () => { await p.addStyleTag({ content: 'form,#why{display:none!important}' }); await p.waitForTimeout(700); };
  p.until = async (when, what) => { for (const end = Date.now() + 90_000; !when.test(await what()); await p.waitForTimeout(100)) assert.ok(Date.now() < end, `${when}: ${await what()}`); };
  p.clock = (n) => p.game.locator('.clock .seg button').nth(n).evaluate((b) => b.click());
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); };
const part = process.argv[2], parts = {
  // One village from its first day until it is crowded.
  story: async () => {
    const p = await open({ scale: 2 }); assert.match(await p.panel(), /Land\s*room for 100\s*Its land has room for 90 more/i);
    await p.skip(100); await p.bare(); await p.until(/spreads to new land in [56] days/, p.panel); await p.clock(0); await p.waitForTimeout(500); await shot(p, 'spreading');
    await p.clock(1); await p.until(/We have spread to the \w+ in the [\w-]+\. Our land has room for 200 people now\./, p.says); await p.clock(0); await p.waitForTimeout(800); assert.match(await p.panel(), /2 regions/); await shot(p, 'spread');
    await p.clock(1); await p.skip(200); await p.waitForTimeout(400); await p.clock(0); await p.waitForTimeout(500); assert.match(await p.panel(), /More people than room, so it grows half as fast\. As a town it can take more land\./); await shot(p, 'crowded');
    await p.game.locator('#settlement').screenshot({ path: `${out}/after.jpg`, type: 'jpeg', quality: 85 });
    await p.clock(1); await p.evaluate(() => set(10)); await p.until(/we are more, so we grow half as fast/, p.says); await done(p, 'spreads, and is crowded');
  },
  forest: async () => { const p = await open({ world: 13, scale: 2 }); await p.skip(100); await p.bare(); await p.evaluate(() => set(4)); await p.until(/We have spread to/, p.says); await p.evaluate(() => set(1)); await p.clock(0); await p.waitForTimeout(600); await shot(p, 'forest'); await done(p, `world 13: ${(await p.says()).match(/We have spread[^.]*/)}`); },
  hills: async () => { const p = await open({ world: 6, scale: 2 }); await p.skip(100); await p.bare(); await p.evaluate(() => set(4)); await p.until(/We have spread to/, p.says); await p.evaluate(() => set(1)); await p.clock(0); await p.waitForTimeout(600); await shot(p, 'hills'); await done(p, 'world 6'); },
  ...Object.fromEntries([[320, 640], [390, 844], [900, 700], [1920, 1080]].map(([width, height]) => [`w${width}`, async () => {
    const p = await open({ width, height, dark: width === 1920, scale: width === 390 ? 2 : 1 }); await p.skip(100); await p.bare(); await p.evaluate(() => set(4)); await p.until(/We have spread to/, () => p.game.locator('#advisors').textContent()); await p.evaluate(() => set(1)); await p.clock(0);
    const button = p.game.locator('.toggles button').last(); if (await button.isVisible()) await button.click(); await p.waitForTimeout(500);
    const r = await p.inside.evaluate(() => { const b = document.querySelector('#settlement'), a = b.getBoundingClientRect(); return { in: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight, fits: b.scrollWidth <= b.clientWidth, wide: document.documentElement.scrollWidth <= innerWidth }; });
    assert.ok(Object.values(r).every(Boolean), `${width}: ${JSON.stringify(r)}`); assert.match(await p.panel(), /Land\s*room for 200/i);
    if (width === 390) await shot(p, 'phone'); if (width === 1920) await shot(p, 'dark'); await done(p, `${width} wide`);
  }])),
};
assert.ok(!part || parts[part], `no part ${part}`);
for (const [name, run] of Object.entries(parts)) if (!part || part === name) await run();
await browser.close();
