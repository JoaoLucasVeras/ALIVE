// Takes the report's pictures: node docs/approvals/037-borders-fog/source/pictures.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const shot = async (name, asked, keys = '', { width = 1280, height = 800, dark = false } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' }), faults = [];
  p.on('pageerror', (e) => faults.push(e.message)); await p.goto(url); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.evaluate((a) => show(a), asked);
  await p.waitForTimeout(400); await p.frameLocator('#frame').locator('canvas').first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(1500);
  const f = p.frames().find((x) => x !== p.mainFrame()); for (const key of keys) { await f.evaluate((k) => dispatchEvent(new KeyboardEvent('keydown', { key: k })), key); await p.waitForTimeout(80); }
  await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); assert.deepEqual(faults, []); await p.close();
};
await Promise.all([shot('fog', '?land=7&peoples&fog', '---'), shot('near', '?land=7&peoples&fog'), shot('game', '?world=7')]);
await Promise.all([shot('large', '?land=7&peoples&size=large', '-------'), shot('islands', '?land=12&peoples&shape=islands', '-----'), shot('dark-game', '?world=7', '', { dark: true })]);
await Promise.all([shot('dark-fog', '?land=7&peoples&fog', '---', { dark: true }), shot('phone', '?world=7', '', { width: 390, height: 844 })]);
await browser.close(); console.log('pictures taken');
