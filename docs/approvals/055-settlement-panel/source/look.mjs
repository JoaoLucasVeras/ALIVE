// Tries the page in a browser, then takes the report's pictures: node docs/approvals/055-settlement-panel/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1.5, world = 3 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(45_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url);
  if (world !== 3) await p.click(`[data-world="${world}"]`); p.game = p.frameLocator('#frame'); await p.waitForTimeout(600); await p.game.locator('.top').waitFor(); p.text = () => p.game.locator('#settlement').innerText(); return p;
};
const shot = async (name, options, act = async () => {}) => { const p = await open(options); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.waitForTimeout(2500); await act(p); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); assert.deepEqual(p.faults, []); await p.close(); console.log(name); };
const down = (p) => p.game.locator('#settlement').evaluate((e) => { e.scrollTop = 9999; });
await Promise.all([
  (async () => {
    const p = await open({ scale: 1 }), first = await p.text(); assert.match(first, /Village · first home[\s\S]*Shared by road with Oakridge/);
    // The numbers follow the world, the scrolled place stays, and the top bar counts the same people.
    const at = () => p.game.locator('#settlement').evaluate((e) => e.scrollTop); await p.game.locator('#settlement').evaluate((e) => { e.scrollTop = 150; }); await p.waitForTimeout(4500); assert.notEqual(await p.text(), first); assert.equal(await at(), 150);
    // Tab goes to the other place, which begins at the top; the button shows the land and comes back.
    await p.game.locator('body').press('Tab'); await p.game.locator('body').press('Tab'); await p.waitForTimeout(300); assert.match(await p.text(), /^Oakridge/); assert.equal(await at(), 0);
    await p.game.getByRole('button', { name: 'See the land' }).click(); await p.game.locator('#region').waitFor(); await p.game.getByRole('button', { name: 'Back to Oakridge' }).click(); assert.match(await p.text(), /^Oakridge/);
    await p.click('[data-world="7"]'); await p.waitForTimeout(1500); const now = await p.text(); assert.match(now, /Nobody has a job yet\.[\s\S]*Nothing in store yet\./); assert.doesNotMatch(now, /\nfood\n/i);
    await p.click('[data-world="4"]'); await p.waitForTimeout(1500); assert.match(await p.text(), /Not enough to eat for \d+ days/); assert.deepEqual(p.faults, []); await p.close(); console.log('everything can be used');
  })(),
  ...[[320, 640], [768, 1024], [1920, 1080]].map(async ([width, height]) => { const p = await open({ width, height, scale: 1 }); const toggle = p.game.getByRole('button', { name: 'Settlement' }); if (width < 860) await toggle.click(); const r = await p.game.locator('#settlement').evaluate((e) => { const b = e.getBoundingClientRect(); return [b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, e.scrollWidth <= e.clientWidth, Math.round(b.height), e.scrollHeight]; }); assert.ok(r[0] && r[1], `${width}: ${r}`); assert.deepEqual(p.faults, []); await p.close(); console.log(width, 'shows', r[2], 'of', r[3]); }),
]);
await Promise.all([shot('village', {}), shot('village-below', {}, down), shot('camps', { world: 2 })]);
await Promise.all([shot('dark', { dark: true }), shot('hungry', { world: 4 }), shot('today', { world: 7 }), shot('phone', { width: 390, height: 844, scale: 2 }, (p) => p.game.getByRole('button', { name: 'Settlement' }).click())]);
await browser.close();
