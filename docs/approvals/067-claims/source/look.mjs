// Tries the page in a browser and takes the report's pictures: node docs/approvals/067-claims/source/look.mjs [part]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 });
const open = async ({ world = '12', width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(100_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text()));
  await p.goto(url); await p.evaluate((n) => begin(n), world); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); await p.waitForTimeout(900);
  p.inside = p.frames().find((f) => f !== p.mainFrame()); p.list = () => p.locator('#why').textContent(); p.panel = () => p.game.locator('#settlement').innerText();
  p.skip = async (n) => { await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction((to) => people >= to, n); };
  p.tribe = () => p.evaluate(() => document.getElementById('tribe').click());
  p.bare = async () => { await p.addStyleTag({ content: 'form,#why{display:none!important}' }); await p.waitForTimeout(600); };
  p.until = async (when, what) => { for (const end = Date.now() + 90_000; !when.test(await what()); await p.waitForTimeout(60)) assert.ok(Date.now() < end, `${when}: ${await what()}`); };
  p.clock = (n) => p.game.locator('.clock .seg button').nth(n).evaluate((b) => b.click());
  /** Further away, to see the whole border. */
  p.out = async (times = 3) => { for (let i = 0; i < times; i++) { await p.game.locator('#game').press('-'); await p.waitForTimeout(150); } await p.waitForTimeout(500); };
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); };
const owned = async (p) => Number((await p.list()).match(/(\d+) regions? (?:is|are) theirs/)[1]);
const part = process.argv[2], parts = {
  // A band, then a tribe, then a second region: what its border does.
  story: async () => {
    const p = await open({ scale: 2 }); await p.skip(80); assert.equal(await owned(p), 1); await p.clock(0); await p.out(); await shot(p, 'band');
    await p.tribe(); await p.clock(1); await p.until(/5\d%/, p.list); await p.clock(0); await p.waitForTimeout(500); assert.equal(await owned(p), 1); await shot(p, 'claiming');
    await p.clock(1); await p.evaluate(() => set(4)); await p.until(/yours/, p.list); await p.until(/^(?!.*%).*$/s, p.list); await p.clock(0); await p.waitForTimeout(800); console.log(await p.list()); await shot(p, 'border');
    const before = await owned(p); await p.clock(1); await p.evaluate(() => set(10)); await p.until(/covers 2/, p.list); await p.until(/%/, p.list); await p.until(/^(?!.*%).*$/s, p.list); await p.clock(0); await p.waitForTimeout(800); assert.ok((await owned(p)) > before); console.log(await p.list()); await shot(p, 'wider'); await done(p, 'a border that grows');
  },
  near: async () => { const p = await open({ world: '12&near', scale: 2 }); await p.skip(80); await p.out(); await p.tribe(); await p.evaluate(() => set(4)); await p.until(/both claim it/, p.list); await p.until(/^(?!.*%).*$/s, p.list); await p.clock(0); await p.waitForTimeout(800); console.log(await p.list()); await shot(p, 'near'); await done(p, 'with a neighbour'); },
  // What a claim looks like in the panel about a region.
  panel: async () => { const p = await open({ scale: 2 }); await p.skip(80); await p.out(); await p.tribe(); await p.until(/5\d%/, p.list); await p.clock(0); await p.mouse.click(547, 445); await p.waitForTimeout(700); const text = await p.game.locator('#region').innerText(); assert.match(text, /Claims\s+Ashvale\s+\d\d%/i); await shot(p, 'claim'); await p.game.locator('#region').screenshot({ path: `${out}/claim-panel.jpg`, type: 'jpeg', quality: 85 }); await done(p, text.replaceAll('\n', ' ')); },
  forest: async () => { const p = await open({ world: '13' }); await p.skip(80); await p.out(); await p.tribe(); await p.evaluate(() => set(4)); await p.until(/yours/, p.list); await p.until(/^(?!.*%).*$/s, p.list); await done(p, `forest: ${await p.list()}`); },
  hills: async () => { const p = await open({ world: '6' }); await p.skip(80); await p.out(); await p.tribe(); await p.evaluate(() => set(4)); await p.until(/yours/, p.list); await p.until(/^(?!.*%).*$/s, p.list); await done(p, `hills: ${await p.list()}`); },
  ...Object.fromEntries([[320, 640], [390, 844], [900, 700], [1920, 1080]].map(([width, height]) => [`w${width}`, async () => {
    const p = await open({ width, height, dark: width === 1920, scale: width === 390 ? 2 : 1 }); await p.skip(80); await p.out(width < 500 ? 2 : 3); await p.tribe(); await p.evaluate(() => set(4)); await p.until(/yours/, p.list); await p.until(/^(?!.*%).*$/s, p.list); await p.clock(0); await p.bare();
    const r = await p.inside.evaluate(() => document.documentElement.scrollWidth <= innerWidth); assert.ok(r && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`);
    if (width === 390) await shot(p, 'phone'); if (width === 1920) await shot(p, 'dark'); await done(p, `${width} wide`);
  }])),
};
assert.ok(!part || parts[part], `no part ${part}`);
for (const [name, run] of Object.entries(parts)) if (!part || part === name) await run();
await browser.close();
