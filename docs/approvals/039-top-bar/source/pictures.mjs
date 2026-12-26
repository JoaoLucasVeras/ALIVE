// Takes the report's pictures: node docs/approvals/039-top-bar/source/pictures.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = async (name, asked, { open = false, low = false, width = 1280, height = 800, dark = false } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' }), faults = [], game = p.frameLocator('#frame');
  p.on('pageerror', (e) => faults.push(e.message)); await p.goto(url); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.evaluate((a) => show(a), asked);
  await p.waitForTimeout(400); await game.locator('.top').waitFor({ timeout: 60_000 }); await p.waitForTimeout(1500);
  if (low) { await game.locator('.top .low').first().waitFor({ state: 'attached', timeout: 30_000 }); await game.getByLabel('Pause').click(); }
  if (open) await game.locator('.more').click(); await p.mouse.move(12, 24); await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); assert.deepEqual(faults, []); await p.close();
};
await Promise.all([shot('game', '?world=7'), shot('later', '?world=7&later', { low: true, width: 1600 }), shot('narrow', '?world=7&later', { low: true, open: true, width: 1000, height: 640 })]);
await Promise.all([shot('dark', '?world=7&later', { low: true, dark: true, width: 1600 }), shot('phone', '?world=7', { width: 390, height: 844 }), shot('phone-later', '?world=7&later', { low: true, open: true, width: 390, height: 844 })]);
// The mockup's own bar, for beside the game's.
const p = await browser.newPage({ viewport: { width: 1600, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }); await p.goto(new URL('../../../mockups/ALIVE-mockup-0.1.html', import.meta.url).href); await p.locator('#toMid').click(); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/mockup.jpg`, quality: 80, type: 'jpeg' });
await browser.close(); console.log('pictures taken');
