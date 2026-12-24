// Measures the page on every world size: node docs/approvals/033-world-thread/source/times.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 960 } });
const ready = () => p.waitForFunction(() => !alive.busy(), null, { timeout: 90_000 });
await p.goto(new URL('../play.html', import.meta.url).href); await ready();
for (const size of ['small', 'medium', 'large', 'huge']) {
  await p.selectOption('#size', size); await p.waitForTimeout(100);
  await ready(); await p.click('#compare'); await ready();
  const { inside, beside } = await p.evaluate(() => found), row = (list) => list.map((time) => String(Math.round(time)).padStart(4)).join(' ');
  console.log(size.padEnd(7), 'before', row(inside), ' now', row(beside), ' (making, fast, saving, heavy rules; ms)');
}
await browser.close();
