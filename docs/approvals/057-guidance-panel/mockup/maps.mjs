// Takes the mockup's pictures of the map from the game as it is in report 056: node docs/approvals/057-guidance-panel/mockup/maps.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), out = fileURLToPath(new URL('maps', import.meta.url)), url = new URL('../../056-first-ai/play.html', import.meta.url).href, browser = await chromium.launch();
/** The camp on one of its first days. `zoom` is where a phone would start, and `bare` leaves the panels out. */
async function take(name, { width, height, dark = false, zoom, bare = false }) {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: bare ? 1 : 2 }); p.setDefaultTimeout(60_000); await p.goto(url);
  const inside = p.frameLocator('#frame'); await inside.locator('.top').waitFor(); await p.addStyleTag({ content: 'form,#why{display:none!important}' });
  const frame = p.frames().find((f) => f !== p.mainFrame()); await p.waitForTimeout(3000);
  if (zoom) await frame.evaluate((z) => CAMERA.zoomTo(z), zoom);
  if (bare) await frame.addStyleTag({ content: '#panels{display:none!important}' });
  await p.waitForTimeout(5000); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 74 }); await p.close(); console.log(name);
}
const phone = { width: 390, height: 844 }, computer = { width: 1180, height: 800, bare: true, zoom: 1.45 };
for (const dark of [false, true]) { const theme = dark ? 'dark' : 'light'; await take(`camp-${theme}`, { ...computer, dark }); await take(`phone-now-${theme}`, { ...phone, dark }); await take(`phone-new-${theme}`, { ...phone, dark, zoom: 1.45 }); }
await browser.close();
