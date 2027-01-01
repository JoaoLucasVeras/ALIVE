// Tries the page in a browser, then takes the report's pictures: node docs/approvals/056-first-ai/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1.5 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(45_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor();
  p.top = () => p.game.locator('.top').innerText(); p.why = () => p.locator('#why').innerText();
  /** Lets time run fast until the top bar says what is asked. */
  p.until = async (when, seconds = 90, pace = 40) => { await p.evaluate((n) => set(n), pace); for (const end = Date.now() + seconds * 1000; !when.test(await p.top()); await p.waitForTimeout(100)) assert.ok(Date.now() < end, `${when}: ${await p.top()}`); await p.evaluate(() => set(1)); await p.waitForTimeout(3000); };
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); };
const shot = async (name, options, act = async () => {}) => { const p = await open(options); await act(p); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); await done(p, name); };
if (process.argv[2] !== 'pictures') await Promise.all([
  (async () => {
    // People have work within the first days, and the reasons, the panel and the top bar say so.
    const p = await open({ scale: 1 }); await p.waitForTimeout(4000); assert.match(await p.why(), /Food for today\s+\d+ people/); assert.match(await p.game.locator('#settlement').innerText(), /Gathering/); assert.match(await p.top(), /Food/);
    // Saving for winter takes a season, and then shows in what they do.
    assert.doesNotMatch(await p.why(), /save for winter/); await p.game.locator('select').nth(1).selectOption({ label: 'Save for winter' }); await p.until(/Year 2 · Autumn/); assert.match(await p.why(), /save for winter/);
    await p.click('#ask'); assert.ok(!(await p.locator('#why').isVisible())); await done(p, 'the way of life changes their work');
  })(),
  (async () => {
    // From the first screen, through the opening story, into the same living world.
    const p = await open({ scale: 1 }); await p.click('#whole'); await p.game.locator('.setup').waitFor(); await p.game.getByText('Continue', { exact: true }).click(); await p.waitForTimeout(500); await p.game.getByText('Start the story').click(); await p.game.getByRole('button', { name: /skip/i }).first().click();
    for (let i = 0; i < 60 && !(await p.game.locator('.top').isVisible()); i++) { const main = p.game.locator('.btn.main').first(); if (await main.isVisible()) { const name = p.game.locator('#nameText'); if (await name.isVisible() && !(await name.inputValue())) await name.fill('Stonemere'); await main.click({ force: true }).catch(() => {}); } await p.waitForTimeout(700); }
    await p.until(/Winter/); assert.match(await p.why(), /Food for today/); console.log((await p.top()).replaceAll('\n', ' ')); await done(p, 'the whole beginning works');
  })(),
  ...[[320, 640], [768, 1024], [1920, 1080]].map(async ([width, height]) => { const p = await open({ width, height, scale: 1 }); await p.until(/Year 1 · Winter/, 60, 10); const r = await p.game.locator('.top').evaluate((e) => { const b = e.getBoundingClientRect(); return [b.left >= 0 && b.right <= innerWidth, document.documentElement.scrollWidth <= innerWidth]; }); assert.ok(r[0] && r[1], `${width}: ${r}`); await done(p, `${width} fits`); }),
]);
await Promise.all([shot('first-days', {}, (p) => p.waitForTimeout(4000)), shot('winter', {}, (p) => p.until(/Year 1 · Winter/, 60, 10)), shot('year-6', {}, (p) => p.until(/Year 6 · Summer/))]);
await Promise.all([shot('dark', { dark: true }, (p) => p.until(/Year 4 · Spring/)), shot('phone', { width: 390, height: 844, scale: 2 }, async (p) => { await p.until(/Year 4 · Summer/); await p.game.locator('#game').press('+'); await p.game.locator('#game').press('+'); })]);
await browser.close();
