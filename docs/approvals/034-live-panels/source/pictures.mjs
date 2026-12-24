// Takes the report's pictures: node docs/approvals/034-live-panels/source/pictures.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = async (name, asked, { width = 1280, height = 800, dark = false, calm = false } = {}, act = async () => {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', reducedMotion: calm ? 'reduce' : 'no-preference' }), faults = [];
  p.on('pageerror', (e) => faults.push(e.message)); await p.goto(url); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.evaluate((a) => show(a, a === '?sample'), asked);
  const game = p.frameLocator('#frame'); await game.locator('.top').waitFor(); await p.waitForTimeout(1500); await act(game, p); await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); assert.deepEqual(faults, []); await p.close();
};
await shot('sample', '?sample', { calm: true }); await shot('world', '?world=7', { calm: true }); await shot('hills', '?world=12'); await shot('dark', '?world=7', { dark: true });
await shot('chosen', '?world=7', {}, async (game, p) => { for (const [area, level] of [['Trade', 'High'], ['Exploration', 'High'], ['Culture', 'Low']]) await game.locator(`[aria-label="${area} focus"] button`, { hasText: level }).click(); await game.locator('#life-food').selectOption('0'); await game.locator('.mini button', { hasText: 'Regional' }).click(); await p.waitForTimeout(6000); });
await shot('phone', '?world=7', { width: 390, height: 844 });
await browser.close(); console.log('pictures taken');
