// Takes the report's pictures: node docs/approvals/038-clicking/source/pictures.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
// Clicks and then points, in pixels from the middle of the picture.
const shot = async (name, asked, { click, point, keys = [], width = 1280, height = 800, dark = false, touch = false } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', hasTouch: touch }), faults = [];
  p.on('pageerror', (e) => faults.push(e.message)); await p.goto(url); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.evaluate((a) => show(a), asked);
  await p.waitForTimeout(400); await p.frameLocator('#frame').locator('.right').waitFor({ state: 'attached', timeout: 60_000 }); await p.waitForTimeout(1500); await p.frames().find((f) => f !== p.mainFrame()).evaluate(() => focus());
  for (const key of keys) { await p.keyboard.press(key); await p.waitForTimeout(300); }
  const at = ([x, y]) => [width / 2 + x, height / 2 + y];
  if (click) { if (touch) await p.touchscreen.tap(...at(click)); else { await p.mouse.move(...at(click)); await p.mouse.down(); await p.mouse.up(); } await p.waitForTimeout(700); }
  if (point) { await p.mouse.move(...at(point)); await p.waitForTimeout(1000); }
  await p.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); assert.deepEqual(faults, []); await p.close();
};
await Promise.all([shot('game', '?world=7', { click: [70, 80], point: [10, -30] }), shot('contested', '?world=7&madeup', { click: [270, -30], point: [-10, 130] })]);
await Promise.all([shot('tab', '?world=7&madeup', { keys: ['Tab', 'Tab'] }), shot('fog', '?world=7', { click: [330, 200] })]);
await Promise.all([shot('dark', '?world=7', { dark: true, click: [70, 80], point: [10, -30] }), shot('phone', '?world=7', { width: 390, height: 844, touch: true, click: [110, -40] })]);
await browser.close(); console.log('pictures taken');
