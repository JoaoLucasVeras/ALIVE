// Takes the report's pictures of the page: node docs/approvals/044-version-0-3/source/look.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
await Promise.all([['old', '0.2', 1200, 1000, 'light'], ['new', '0.3', 1200, 1000, 'light'], ['dark', '0.3', 1200, 1000, 'dark'], ['phone', '0.3', 390, 1170, 'light']].map(async ([name, version, width, height, colorScheme]) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme }); await p.goto(new URL(`../../../versions/${version}/index.html`, import.meta.url).href); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.screenshot({ path: fileURLToPath(new URL(`../${name}.jpg`, import.meta.url)), type: 'jpeg', quality: 75 });
}));
await browser.close();
