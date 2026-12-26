// Takes the report's pictures: node docs/approvals/040-new-game/source/pictures.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = async (name, asked, { second = false, width = 1280, height = 800, dark = false } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light' }), faults = [], game = p.frameLocator('#frame');
  p.on('pageerror', (e) => faults.push(e.message)); await p.goto(url); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.evaluate((a) => show(a), asked);
  await p.waitForTimeout(400); await game.locator('.setup').waitFor({ timeout: 60_000 }); await game.locator('#worldNumber').fill('482913'); await p.waitForTimeout(1500); await p.frames().find((f) => f !== p.mainFrame()).evaluate(() => { document.activeElement.blur(); document.querySelector('.areas').scrollTop = 0; });
  if (second) await game.getByText('Continue').click(); await p.mouse.move(12, 200); await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); assert.deepEqual(faults, []); await p.close();
};
const mockup = async (name, second) => { const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }); await p.goto(new URL('../../../mockups/ALIVE-mockup-0.5.html', import.meta.url).href); if (second) await p.getByText('Continue').click(); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); await p.close(); };
await Promise.all([shot('world', ''), shot('goals', '', { second: true }), mockup('mockup-world'), mockup('mockup-goals', true)]);
await Promise.all([shot('later-world', '?later'), shot('later-goals', '?later', { second: true }), shot('dark', '', { dark: true }), shot('phone', '', { width: 390, height: 844 }), shot('phone-goals', '', { width: 390, height: 844, second: true })]);
await browser.close(); console.log('pictures taken');
