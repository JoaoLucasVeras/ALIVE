// Tries the page in a browser, then takes the report's pictures: node docs/approvals/070-balance-harness/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 900, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); await p.waitForSelector('body[data-ready]'); return p;
};
const pick = (p, food) => p.click(`[data-food="${food}"]`);
{
  const p = await open(), hungry = () => p.locator('.tiles div').nth(3).innerText(), seen = [];
  for (const food of [0, 1, 2]) { await pick(p, food); seen.push((await hungry()).replaceAll('\n', ' ')); } console.log(seen);
  await pick(p, 1);
  // A game played here is the same as one that the tool played. World 7 is taken out first, and played again.
  const before = await p.evaluate(() => { const at = alive.runs[1].findIndex(({ seed }) => seed === 7); return JSON.stringify(alive.runs[1].splice(at, 1)[0]); });
  await p.fill('#seed', '7'); await p.click('#more button'); await p.waitForFunction(() => /is in the charts, played/.test(document.getElementById('says').textContent), null, { timeout: 60_000 });
  const again = await p.evaluate(() => JSON.stringify(alive.runs[1].at(-1))); assert.deepEqual(JSON.parse(again), JSON.parse(before)); console.log(await p.innerText('#says'));
  await p.click('#more button'); assert.ok(await p.isDisabled('#more button'));
  await p.waitForFunction(() => /World 51 is in the charts/.test(document.getElementById('says').textContent), null, { timeout: 60_000 }); assert.match(await p.locator('.tiles').innerText(), /51\s+255 peoples/);
  for (const [typed, says] of [['7', /already/], ['x', /whole number/], ['0', /whole number/]]) { await p.fill('#seed', typed); await p.click('#more button'); assert.match(await p.innerText('#says'), says); }
  await p.locator('.year').nth(9).hover(); assert.match(await p.innerText('#tip'), /people\nThe middle people in year 10/);
  await p.locator('.heat i').nth(25).hover(); assert.match(await p.innerText('#tip'), /of the days/);
  await p.keyboard.press('Tab'); await p.locator('.year').first().focus(); await p.keyboard.press('Tab'); assert.match(await p.innerText('#tip'), /year 2/);
  await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); assert.ok((await p.locator('details tr').count()) > 80); assert.deepEqual(p.faults, []); await p.close();
}
await Promise.all([[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]].map(async ([width, height]) => {
  const p = await open({ width, height }); await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; })); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(p.faults, []); await p.close();
}));
const shot = async (name, options, title) => {
  const p = await open({ scale: 2, ...options });
  if (title) await p.evaluate((t) => { const at = [...document.querySelectorAll('section')].find((each) => each.querySelector('h2').textContent === t); scrollTo(0, at.getBoundingClientRect().top + scrollY - 20); }, title);
  await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85, type: 'jpeg' }); await p.close();
};
await Promise.all([shot('light', {}), shot('steps', {}, 'When they reach each step'), shot('held', {}, 'What holds them back'), shot('dark', { dark: true }, 'What holds them back'), shot('phone', { width: 390, height: 1100 })]);
await browser.close(); console.log('page checks passed');
