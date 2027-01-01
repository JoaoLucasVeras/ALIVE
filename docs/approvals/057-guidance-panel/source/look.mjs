// Tries the page in a browser and takes the report's pictures: node docs/approvals/057-guidance-panel/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(45_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url); p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor();
  p.says = () => p.game.locator('#guidance').innerText(); p.top = () => p.game.locator('.top').innerText();
  p.until = async (read, when, pace = 40) => { await p.evaluate((n) => set(n), pace); for (const end = Date.now() + 60_000; !when.test(await read()); await p.waitForTimeout(60)) assert.ok(Date.now() < end, `${when}: ${await read()}`); await p.evaluate(() => set(1)); };
  p.choose = (area, choice) => p.game.locator(`#life-${area}`).selectOption(choice); p.bare = async () => { await p.addStyleTag({ content: 'form,#why{display:none!important}' }); await p.waitForTimeout(600); };
  return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); await p.close(); console.log(word); };
const shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 });
await Promise.all([
  (async () => {
    // A change is answered at once, also while paused; it settles in, says so and goes quiet.
    const p = await open(); await p.game.getByRole('button', { name: /pause/i }).click(); await p.choose('food', '0'); await p.waitForTimeout(300); assert.match(await p.says(), /keep food for 15 days[^]*Starts next morning/);
    await p.game.locator('.clock .seg button').nth(1).click(); await p.until(p.says, /\b1[0-4] days left/, 1); await p.until(p.says, /Settled in/, 10); await p.until(p.says, /^(?![^]*Settled in)/, 10); assert.equal(await p.game.locator('.answer').count(), 0);
    // What counts later can be set, and says so. A third High is refused.
    await p.choose('learning', '2'); await p.waitForTimeout(300); assert.equal(await p.game.locator('.answer').count(), 0); assert.equal(await p.game.locator('#life-learning').inputValue(), '2');
    const high = (name) => p.game.getByRole('group', { name: `${name} focus` }).getByText('High').click(); await high('Trade'); assert.match(await p.says(), /Trade is now High\. Your people will follow it once/); await high('Culture'); await high('Expansion'); assert.match(await p.says(), /already High/);
    await done(p, 'the panel answers');
  })(),
  (async () => {
    // From the first screen, through the opening story, into the same panel.
    const p = await open(); await p.click('#whole'); await p.game.locator('.setup').waitFor(); await p.game.getByText('Continue', { exact: true }).click(); await p.waitForTimeout(500); await p.game.getByText('Start the story').click(); await p.game.getByRole('button', { name: /skip/i }).first().click();
    for (let i = 0; i < 60 && !(await p.game.locator('.top').isVisible()); i++) { const main = p.game.locator('.btn.main').first(); if (await main.isVisible()) { const name = p.game.locator('#nameText'); if (await name.isVisible() && !(await name.inputValue())) await name.fill('Stonemere'); await main.click({ force: true }).catch(() => {}); } await p.waitForTimeout(700); }
    await p.choose('work', '2'); await p.waitForTimeout(300); assert.match(await p.says(), /build, craft and fetch/); await done(p, 'the whole beginning works');
  })(),
  ...[[320, 640], [768, 1024], [1920, 1080]].map(async ([width, height]) => {
    const p = await open({ width, height }); await p.bare(); if (width <= 860) await p.game.getByRole('button', { name: 'Orders' }).click(); await p.choose('land', '0'); await p.waitForTimeout(400);
    const r = await p.game.locator('#guidance').evaluate((e) => { const b = e.getBoundingClientRect(), a = e.querySelector('.answer').getBoundingClientRect(); return [b.left >= 0 && b.right <= innerWidth, e.scrollWidth <= e.clientWidth, a.bottom <= b.bottom + 1, document.documentElement.scrollWidth <= innerWidth]; }); assert.ok(r.every(Boolean), `${width}: ${r}`); await done(p, `${width} fits`);
  }),
]);
await Promise.all([false, true].map(async (dark) => { const p = await open({ dark, scale: 1.5 }); await p.bare(); await p.choose('food', '0'); await p.until(p.says, /\b9 days left/, 4); await p.choose('work', '2'); await p.waitForTimeout(500); await shot(p, dark ? 'dark' : 'settling'); await done(p, dark ? 'dark' : 'settling'); }));
await Promise.all([
  (async () => { const p = await open({ width: 390, height: 844, scale: 2 }); await p.bare(); await p.waitForTimeout(3000); await shot(p, 'phone-start'); await p.game.getByRole('button', { name: 'Orders' }).click(); await p.choose('food', '0'); await p.waitForTimeout(500); await shot(p, 'phone-panel'); await done(p, 'phone'); })(),
]);
await browser.close();
