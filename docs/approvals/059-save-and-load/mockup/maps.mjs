// Takes the picture behind the first screen from the game itself: start `npm run dev` in game/, then node docs/approvals/059-save-and-load/mockup/maps.mjs <address>
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), out = fileURLToPath(new URL('maps', import.meta.url)), browser = await chromium.launch();
for (const [size, width, height] of [['wide', 1180, 760], ['phone', 390, 760]]) for (const colorScheme of ['light', 'dark']) {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme }); await p.goto(process.argv[2]); await p.locator('.setup').waitFor(); await p.waitForTimeout(1500);
  await p.addStyleTag({ content: '#panels{visibility:hidden!important}' }); await p.screenshot({ path: `${out}/first-${size}-${colorScheme}.jpg`, type: 'jpeg', quality: 72 }); await p.close();
}
await browser.close();
