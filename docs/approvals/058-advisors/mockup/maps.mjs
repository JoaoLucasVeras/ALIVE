// Takes the mockup's pictures of the map from the game as it is in report 057: node docs/approvals/058-advisors/mockup/maps.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), out = fileURLToPath(new URL('maps', import.meta.url)), url = new URL('../../057-guidance-panel/play.html', import.meta.url).href, browser = await chromium.launch();
/** The camp of world 7 in the middle of a picture larger than the mockup's stage, so that the map can move there. */
for (const dark of [false, true]) {
  const p = await browser.newPage({ viewport: { width: 1900, height: 1240 }, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(60_000); await p.goto(url);
  const inside = p.frameLocator('#frame'), top = inside.locator('.top'); await top.waitFor(); await p.addStyleTag({ content: 'form,#why{display:none!important}' });
  const frame = p.frames().find((f) => f !== p.mainFrame()); await p.waitForTimeout(1500); await frame.evaluate(() => CAMERA.zoomTo(1.45));
  for (const [name, date] of [['summer', /Summer · day [5-9]/], ['winter', /Winter · day ([6-9]|1[0-3])/]]) {
    await p.evaluate(() => set(10)); for (const end = Date.now() + 120_000; !date.test(await top.innerText()); await p.waitForTimeout(80)) assert.ok(Date.now() < end, name);
    await p.evaluate(() => set(1)); await p.waitForTimeout(1500); const style = await frame.addStyleTag({ content: '#panels{visibility:hidden!important}' }); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${name}-${dark ? 'dark' : 'light'}.jpg`, type: 'jpeg', quality: 66 }); await style.evaluate((e) => e.remove()); console.log(name, dark);
  }
  await p.close();
}
await browser.close();
