// Tries the page in a browser and takes the report's pictures: node docs/approvals/063-villages/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 82 });
const open = async ({ world = 12, width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(60_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text()));
  await p.goto(url); await p.evaluate((n) => begin(n), world); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); await p.waitForTimeout(900);
  p.inside = p.frames().find((f) => f !== p.mainFrame()); p.panel = () => p.game.locator('#settlement').innerText(); p.says = () => p.game.locator('#advisors').innerText();
  p.village = async () => { await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction(() => document.getElementById('skip').disabled); await p.waitForTimeout(600); };
  p.bare = async () => { await p.addStyleTag({ content: 'form,#why{display:none!important}' }); await p.waitForTimeout(700); };
  p.pause = () => p.game.locator('.clock .seg button').first().evaluate((b) => b.click());
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); };
const part = process.argv[2], parts = {
  roles: () => [[12, 'Farming', 'plains', 'farming'], [13, 'Timber', 'forests', 'timber'], [6, 'Mining', 'hills', 'mining']].map(async ([world, name, land, word]) => {
    const p = await open({ world, scale: 2 }); assert.match(await p.panel(), /Next: Village/i); assert.doesNotMatch(await p.panel(), /Good at/i);
    await p.village(); await p.bare(); await p.pause();
    assert.match(await p.panel(), new RegExp(`Good at\\s*${name}[\\s\\S]*The ${land} around it suit this`, 'i')); assert.match(await p.says(), new RegExp(`We are a village now\\. ${land} lie all around us, so we turn to ${word}\\.`, 'i')); assert.match(await p.panel(), /Next: Town/i);
    await shot(p, word); await done(p, `${name} in world ${world}`);
  }),
  change: () => [(async () => {
    const p = await open({ world: 12, scale: 2 }); await p.village(); 
    const row = p.game.locator('#guidance').getByRole('group', { name: /Technology/i }); await row.getByText('High').click(); await p.bare();
    await p.evaluate(() => set(10)); for (const end = Date.now() + 40_000; !/we turn to learning/.test(await p.says()); await p.waitForTimeout(100)) assert.ok(Date.now() < end, await p.says());
    await p.evaluate(() => set(1)); await p.pause(); assert.match(await p.panel(), /Technology is High, so it changes to learning in \d+ days?\./); await shot(p, 'change');
    await p.game.locator('.clock .seg button').nth(1).evaluate((b) => b.click()); await p.evaluate(() => set(20)); for (const end = Date.now() + 40_000; !/Good at\s*Learning/i.test(await p.panel()); await p.waitForTimeout(100)) assert.ok(Date.now() < end, await p.panel());
    await done(p, 'a village turns to learning');
  })()],
  fits: () => [[320, 640], [390, 844], [900, 700], [1920, 1080]].map(async ([width, height]) => {
    const p = await open({ width, height, dark: width === 1920, scale: width === 390 ? 2 : 1 }); await p.village(); await p.bare(); await p.pause();
    const button = p.game.locator('.toggles button').last(); if (await button.isVisible()) await button.click(); await p.waitForTimeout(500);
    const r = await p.inside.evaluate(() => { const b = document.querySelector('#settlement'), a = b.getBoundingClientRect(); return { in: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight, fits: b.scrollWidth <= b.clientWidth, wide: document.documentElement.scrollWidth <= innerWidth }; });
    assert.ok(Object.values(r).every(Boolean), `${width}: ${JSON.stringify(r)}`); assert.match(await p.panel(), /Good at/i);
    if (width === 390) await shot(p, 'phone'); if (width === 1920) await shot(p, 'dark'); await done(p, `${width} wide`);
  }),
};
for (const [name, run] of Object.entries(parts)) if (!part || part === name) await Promise.all(run());
await browser.close();
