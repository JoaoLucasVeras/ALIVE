// Tries the setup screens in a browser and takes the report's pictures. In game/, with Playwright available:
//   node ../docs/approvals/020-winning/source/look.mjs [folder for the pictures]
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => new URL(path, import.meta.url).href;
const PAGE = file('../play.html'), OLD = file('../../../mockups/ALIVE-mockup-0.1.html'), out = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url));
const browser = await chromium.launch();
let passed = 0;
const check = async (name, run) => { await run(); passed++; console.log(`ok ${name}`); };
const open = async (url, { width = 1440, height = 810, dark = false, scale = 1, fonts = true } = {}) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' });
  page.faults = []; page.on('pageerror', (e) => page.faults.push(e.message));
  await page.addInitScript(() => { // a clock that only moves when told, so every run draws the same moments
    let now = 0, due = []; performance.now = () => now; window.requestAnimationFrame = (f) => due.push(f);
    window.frames40 = (ms) => { for (let i = 0; i < ms / 40; i++) { now += 40; const run = due; due = []; run.forEach((f) => f(now)); } };
  });
  if (!fonts) await page.route(/fonts\.g/, (r) => r.abort());
  page.pass = (ms) => page.evaluate((n) => window.frames40(n), ms);
  await page.goto(url); await page.evaluate(() => document.fonts.ready); await page.pass(1500);
  return page;
};
const text = (page, s) => page.locator(s).innerText();
const next = async (page) => { await page.click('.story .main'); await page.pass(300); };

await Promise.all([
  check('size sets the rivals, and they stay between 1 and the most', async () => {
    const p = await open(PAGE);
    for (const [v, n] of [['small', 2], ['medium', 4], ['large', 6], ['huge', 15]]) {
      await p.click(`label:has([value=${v}])`); assert.equal(await text(p, '#out-rivals'), String(n));
      assert.equal(await p.getAttribute('[data-key=rivals][data-by="1"]', 'aria-disabled'), 'true');
    }
    for (let i = 0; i < 20; i++) await p.click('[data-key=rivals][data-by="-1"]', { force: true });
    assert.equal(await text(p, '#out-rivals'), '1'); assert.deepEqual(p.faults, []);
  }),
  check('each length sets every goal', async () => {
    const p = await open(PAGE); await next(p);
    for (const [v, want] of [['short', ['600', 'Iron', '50%']], ['long', ['4,000', 'Last era', '66%']], ['medium', ['1,500', 'Medieval', '60%']]]) {
      await p.click(`label:has([value=${v}])`); assert.deepEqual(await p.locator('.steps output').allInnerTexts(), want);
    }
  }),
  check('changing one goal keeps the others and is named as your own', async () => {
    const p = await open(PAGE); await next(p); await p.click('[data-key=people][data-by="1"]');
    assert.deepEqual(await p.locator('.steps output').allInnerTexts(), ['2,000', 'Medieval', '60%']);
    assert.equal(await p.locator('[name=length]:checked').count(), 0); assert.match(await text(p, '#winForm'), /Your own numbers/);
    await p.click('[data-key=people][data-by="-1"]'); assert.equal(await p.locator('[value=medium]:checked').count(), 1);
  }),
  check('the last way that is on cannot be turned off', async () => {
    const p = await open(PAGE); await next(p);
    for (const w of ['prosperity', 'knowledge', 'influence']) await p.click(`.switch:has([name=way-${w}])`);
    assert.match(await text(p, '.adv'), /Conquest is the only way/); await p.click('.switch:has([name=way-conquest])');
    assert.ok(await p.isChecked('[name=way-conquest]')); assert.match(await text(p, '.adv'), /has to stay on/);
  }),
  check('Back and forth keeps every choice', async () => {
    const p = await open(PAGE); await p.click('label:has([value=large])'); await p.fill('#worldNo', '777'); await next(p);
    await p.click('.switch:has([name=rivalsWin])'); await p.click('[data-story=toWorld]'); assert.ok(await p.isChecked('[value=large]')); assert.equal(await p.inputValue('#worldNo'), '777');
    await next(p); assert.ok(!(await p.isChecked('[name=rivalsWin]')));
  }),
  check('keyboard alone: focus stays on the control that was used', async () => {
    const p = await open(PAGE); await p.keyboard.press('Tab'); await p.keyboard.press('ArrowRight');
    assert.ok(await p.isChecked('[value=large]')); assert.equal(await p.evaluate(() => document.activeElement.value), 'large');
    await next(p); await p.focus('[name=way-influence]'); await p.keyboard.press('Space');
    assert.ok(!(await p.isChecked('[name=way-influence]'))); assert.equal(await p.evaluate(() => document.activeElement.name), 'way-influence');
  }),
  check('both starts lead into the approved story, up to the first order', async () => {
    for (const quick of [true, false]) {
      const p = await open(PAGE); if (quick) await p.click('[data-story=quick]'); else { await next(p); await next(p); }
      await p.pass(1000); assert.match(await text(p, '#storyLine'), /long winter/);
      await p.click('[data-story=skip]'); await p.click('#nameForm .main'); await p.click('[data-story=onward]'); await p.click('#lifeForm .main'); await p.click('#goalForm .main');
      for (let i = 0; i < 80 && !(await p.locator('[data-story=first]').count()); i++) await p.pass(200);
      await p.click('[data-story=first]'); await p.pass(500); assert.ok(await p.isVisible('#composer')); assert.deepEqual(p.faults, []);
    }
  }),
  check('nothing is cut off sideways, from 320 to 1920 wide', async () => {
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1024, 768], [1920, 1080]]) {
      const p = await open(PAGE, { width, height });
      for (let k = 0; k < 2; k++) {
        const wide = await p.evaluate(() => [...document.querySelectorAll('.setup, .setup .areas, .setup .one, .setup .txt, .setup .three label, .setup output')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className + e.innerText));
        assert.deepEqual(wide, [], `${width}`); await next(p);
      }
    }
  }),
  check('the approved screens after the setup are pixel for pixel the same', async () => {
    const at = async (url) => {
      const p = await open(url, { fonts: false }), shots = []; // the camera follows the height of the words, so a font arriving late would move both pages by chance
      for (const step of [null, 'skip', '#nameForm .main', 'onward', '#lifeForm .main']) {
        if (step) await p.click(step.startsWith('#') ? step : `[data-story=${step}]`);
        await p.evaluate(() => { document.activeElement.blur(); window.frames40(2000); }); shots.push(await p.screenshot({ caret: 'hide' }));
      }
      return shots;
    };
    const [a, b] = await Promise.all([at(OLD), at(`${PAGE}#story`)]); a.forEach((s, i) => { assert.ok(s.equals(b[i]), `screen ${i + 1} differs`); }); console.log(`   ${a.length} screens compared`);
  }),
]);
const shot = async (name, options, act = async () => {}) => { const p = await open(PAGE, { scale: 2, ...options }); await act(p); await p.evaluate(() => document.activeElement.blur()); await p.pass(300); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 82, type: 'jpeg' }); };
const own = async (p) => { await next(p); await p.click('[data-key=people][data-by="1"]'); await p.click('.switch:has([name=way-conquest])'); await p.click('.switch:has([name=rivalsWin])'); };
await Promise.all([
  shot('world', {}), shot('wins', {}, next), shot('own', {}, own), shot('dark', { dark: true }, next),
  shot('phone', { width: 390, height: 844 }, next), shot('phone-world', { width: 390, height: 844 }),
]);
const before = await open(OLD, { scale: 2 }); await before.click('[data-story=skip]'); await before.click('#nameForm .main'); await before.click('[data-story=onward]'); await before.pass(2500);
await before.evaluate(() => document.activeElement.blur()); await before.screenshot({ path: `${out}/approved.jpg`, quality: 82, type: 'jpeg' });
await browser.close();
console.log(`${passed} of ${passed} checks passed, 7 pictures`);
