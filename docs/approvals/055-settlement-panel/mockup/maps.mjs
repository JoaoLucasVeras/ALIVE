// Takes the maps behind the mockup's panel, from the game as it is in report 054: node docs/approvals/055-settlement-panel/mockup/maps.mjs
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), out = fileURLToPath(new URL('maps', import.meta.url)), file = join(mkdtempSync(join(tmpdir(), 'alive-')), 'game.html');
// Without the names on the map, as the places in the mockup have other numbers.
const game = readFileSync(new URL('../../054-living-map/play.html', import.meta.url), 'utf8'), bare = game.replace('this.#names.addChild(', 'this.#names.alpha=0;this.#names.addChild('); if (bare === game) throw new Error('the names are still there');
writeFileSync(file, bare);
const browser = await chromium.launch(), number = (s) => { const [, y, n, d] = s.match(/Year (\d+) · (\w+) · day (\d+)/) ?? [0, 0, '', 0]; return y * 60 + ['Spring', 'Summer', 'Autumn', 'Winter'].indexOf(n) * 15 + Number(d); };
for (const theme of ['light', 'dark']) for (const [name, date, zoom] of [['camp', 'Year 1 · Spring · day 8', 2.3], ['winter', 'Year 1 · Winter · day 4', 2.1], ['village', 'Year 2 · Summer · day 2', 1.9]]) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: theme }); p.setDefaultTimeout(90_000); await p.goto(pathToFileURL(file).href);
  const inside = p.frameLocator('#frame'); await inside.locator('.top').waitFor(); const frame = p.frames().find((f) => f !== p.mainFrame());
  await p.addStyleTag({ content: 'form{display:none!important}' }); await p.evaluate(() => set(10));
  while (number(await inside.locator('.top').innerText()) < number(date)) await p.waitForTimeout(100);
  await p.evaluate(() => set(1)); await frame.evaluate((z) => { CAMERA.zoomTo(z); CAMERA.lookAt(CAMERA.x + 40, CAMERA.y); }, zoom); await p.waitForTimeout(6000);
  await frame.addStyleTag({ content: '#panels{display:none!important}' }); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${name}-${theme}.jpg`, type: 'jpeg', quality: 72 }); await p.close(); console.log(name, theme);
}
await browser.close();
