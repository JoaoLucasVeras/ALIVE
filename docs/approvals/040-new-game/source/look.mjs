// Tries the new game screen in a browser: node docs/approvals/040-new-game/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, browser = await chromium.launch();
const open = async (asked = '', { width = 1280, height = 800, shut, context } = {}) => {
  const p = await (context ?? browser).newPage(context ? undefined : { viewport: { width, height }, reducedMotion: 'reduce' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.setDefaultTimeout(20_000); p.game = p.frameLocator('#frame');
  // Keeps what the world's thread was asked for, and what it answered. Can also refuse to keep anything, or to make a world.
  await p.addInitScript((shut) => { const Real = globalThis.Worker; globalThis.asked = []; globalThis.Worker = class extends Real { postMessage(m) { globalThis.asked.push(m); super.postMessage(shut === 'world' && m.type === 'start' ? { ...m, settings: { ...m.settings, civilisations: 0 } } : m); } };
    if (shut === 'storage') Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('blocked'); } }); }, shut);
  await p.goto(url); if (asked) await p.evaluate((a) => show(a), asked); await p.waitForTimeout(300); await p.game.locator(asked.includes('world=') || asked.includes('sample') ? '.top' : '.setup').waitFor({ timeout: 60_000 }); await p.waitForTimeout(300); return p;
};
const inside = (p) => p.frames().find((f) => f !== p.mainFrame()), started = (p) => inside(p).evaluate(() => globalThis.asked.find((m) => m.type === 'start')?.settings);
const again = async (p, asked = '') => { await p.evaluate((a) => show(a), asked); await p.waitForTimeout(400); await p.game.locator('.setup').waitFor({ timeout: 60_000 }); await p.waitForTimeout(300); };
const playing = (p) => p.game.locator('.top').waitFor({ timeout: 60_000 }), done = async (p) => { assert.deepEqual(p.faults, []); await p.close(); };
const picked = (p) => p.game.locator('.setup input:checked').evaluateAll((all) => all.map((e) => e.value));
const flip = (p, name) => p.game.getByRole('switch', { name }).click({ force: true });

const parts = [
  async () => { // Every open choice reaches the world, and is remembered. The number is new each time.
    for (const [name, size] of [['Small', 'small'], ['Large', 'large']]) {
      const p = await open(); await p.game.getByText(name, { exact: true }).click({ force: true }); await p.game.locator('#worldNumber').fill('77'); await p.game.getByText('Continue').click({ force: true }); await p.game.getByText('Start the story').click({ force: true }); const from = Date.now(); await playing(p);
      assert.deepEqual(await started(p), { seed: 77, size, shape: 'continent', civilisations: 1 }); assert.equal(await inside(p).locator('.sky, .story').count(), 0); assert.equal(await inside(p).evaluate(() => document.getElementById('game').className), '');
      console.log(`${name}: a game with world 77 began after ${((Date.now() - from) / 1000).toFixed(1)} seconds`); await again(p); assert.deepEqual(await picked(p), [size, 'continent']); assert.notEqual(await p.game.locator('#worldNumber').inputValue(), '77'); await done(p);
    }
  },
  async () => { // Quick start uses the usual settings, whatever was picked, and does not replace what is remembered.
    const p = await open(); await p.game.getByText('Small', { exact: true }).click({ force: true }); await p.game.getByText('Continue').click({ force: true }); await p.game.getByText('Start the story').click({ force: true }); await playing(p); await again(p); assert.equal((await picked(p))[0], 'small');
    await p.game.getByText('Quick start').click({ force: true }); await playing(p); const { seed, ...rest } = await started(p); assert.deepEqual(rest, { size: 'medium', shape: 'continent', civilisations: 1 }); assert.ok(seed >= 100000 && seed < 1e6); await again(p); assert.equal((await picked(p))[0], 'small');
    console.log('quick start: one click, a medium world with a random number, and the remembered size stayed small'); await done(p);
  },
  async () => { // What comes later cannot be picked by mouse or keyboard, and the keyboard alone is enough.
    const p = await open(); const locked = p.game.locator('.setup input:disabled'); assert.equal(await locked.count(), 7); for (const t of ['Huge', 'Several continents', 'Islands', 'Calm', 'Fierce']) await p.game.getByText(t, { exact: false }).first().click({ force: true }); await flip(p, 'Places can change sides'); assert.deepEqual(await picked(p), ['medium', 'continent']);
    await p.game.locator('h2').focus(); const path = []; for (let i = 0; i < 7; i++) { await p.keyboard.press('Tab'); path.push(await inside(p).evaluate(() => { const e = document.activeElement; return e.id || e.value || e.textContent; })); } assert.deepEqual(path.slice(0, 6), ['medium', 'continent', 'worldNumber', 'New', 'Quick start', 'Continue']);
    await p.game.locator('h2').focus(); await p.keyboard.press('Tab'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); assert.equal((await picked(p))[0], 'small', 'skips huge'); await p.game.locator('#worldNumber').focus(); await p.keyboard.press('Control+A'); await p.keyboard.type('a12b'); assert.equal(await p.game.locator('#worldNumber').inputValue(), '12'); await p.keyboard.press('Enter');
    await p.game.getByText('How is the game won?').waitFor(); await p.waitForTimeout(100); assert.equal(await inside(p).evaluate(() => document.activeElement.tagName), 'H2'); assert.equal(await locked.count(), 8); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await p.game.getByText('What kind of world?').waitFor(); assert.equal(await p.game.locator('#worldNumber').inputValue(), '12');
    await p.game.locator('#worldNumber').fill(''); await p.game.locator('h2').click(); assert.equal(await p.game.locator('#worldNumber').inputValue(), '12', 'an empty number goes back'); await p.game.locator('#worldNumber').fill('000'); await p.game.locator('h2').click(); assert.equal(await p.game.locator('#worldNumber').inputValue(), '12');
    await p.game.getByLabel('New world number').click(); assert.notEqual(await p.game.locator('#worldNumber').inputValue(), '12'); console.log('locked choices stay locked; Tab, arrows and Enter are enough; wrong numbers are refused'); await done(p);
  },
  async () => { // With every choice open: the numbers, the last way, and rivals in the world.
    const p = await open('?later'), g = p.game, out = g.locator('.steps output'); await g.getByText('Small', { exact: true }).click({ force: true }); assert.equal(await out.innerText(), '2'); for (let i = 0; i < 4; i++) await g.getByRole('button', { name: 'Less: rivals' }).click({ force: true }); assert.equal(await out.innerText(), '1'); await g.getByRole('button', { name: 'More: rivals' }).click(); await g.getByText('Several continents').click({ force: true }); await g.getByText('Calm', { exact: true }).click({ force: true }); await flip(p, 'Places can change sides'); await g.locator('#worldNumber').fill('5'); await g.getByText('Continue').click({ force: true });
    const values = {}; for (const goal of ['people', 'era', 'share of the votes']) { const seen = []; const less = g.getByRole('button', { name: `Less: ${goal}` }), more = g.getByRole('button', { name: `More: ${goal}` }), at = g.getByRole('group', { name: goal, exact: true }).locator('output'); while ((await less.getAttribute('aria-disabled')) !== 'true') await less.click(); seen.push(await at.innerText()); while ((await more.getAttribute('aria-disabled')) !== 'true') { await more.click(); seen.push(await at.innerText()); } values[goal] = seen.join(' '); } console.log(JSON.stringify(values)); assert.ok(await g.getByText('Your own numbers').isVisible());
    for (const w of ['Prosperity', 'Knowledge', 'Influence']) await flip(p, w); for (let i = 0; i < 3; i++) { await flip(p, 'Conquest'); assert.equal(await g.getByRole('switch', { name: 'Conquest' }).isChecked(), true); } assert.ok(await g.getByText('One way to win has to stay on.').isVisible()); await flip(p, 'Rivals can win too'); assert.ok(await g.getByText('Conquest is the only way to win this game.').isVisible());
    await g.getByText('Start the story').click({ force: true }); await playing(p); assert.deepEqual(await started(p), { seed: 5, size: 'small', shape: 'continents', civilisations: 3 });
    await again(p, '?later'); assert.deepEqual((await picked(p)).slice(0, 3), ['small', 'continents', 'calm']); assert.equal(await g.getByRole('switch').isChecked(), true); await g.getByText('Continue').click({ force: true }); assert.deepEqual(await g.getByRole('switch').evaluateAll((a) => a.map((e) => e.checked)), [false, false, false, true, false]); console.log('with every choice open, all of them are remembered, and the open world got 2 rivals'); await done(p);
  },
  async () => { // A browser that keeps nothing, and a world that cannot be made.
    const p = await open('', { shut: 'storage' }); await p.game.getByText('Continue').click({ force: true }); await p.game.getByText('Start the story').click({ force: true }); await playing(p); await done(p);
    const q = await open('', { shut: 'world' }); await q.game.getByText('Quick start').click({ force: true }); await q.game.getByRole('alert').waitFor(); assert.match(await q.game.getByRole('alert').innerText(), /Try another world number/); assert.ok(await q.game.getByText('Continue').isEnabled()); console.log('works without storage; a world that fails says so and lets you try again'); await done(q);
  },
  async () => { // Addresses that skip the screens still do.
    for (const asked of ['?world=7', '?sample']) { const p = await open(asked); assert.equal(await p.game.locator('.story').count(), 0); await done(p); } console.log('?world=7 and ?sample still open at once');
  },
  async () => { // Every size of window: nothing runs off the side, and the buttons are always in sight.
    const p = await open(); let n = 0; for (const screen of [0, 1]) { if (screen) await p.game.getByText('Continue').click({ force: true }); for (const w of [1920, 1440, 1280, 1000, 861, 860, 844, 600, 390, 360, 320]) for (const h of w >= 600 ? [1080, 800, 600, 390] : [1080, 800, 600]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(50);
      const bad = await inside(p).evaluate(() => { const card = document.querySelector('.setup').getBoundingClientRect(), all = [...document.querySelectorAll('.setup :is(.txt,.three,.steps,.world,.switch,button,legend)')].map((e) => e.getBoundingClientRect()); return { side: all.filter((r) => r.left < card.left || r.right > card.right).length, buttons: [...document.querySelectorAll('.setup footer button')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > innerHeight || r.top < 0; }).length, wide: document.querySelector('.areas').scrollWidth > document.querySelector('.areas').clientWidth, areas: document.querySelector('.areas').clientHeight }; });
      assert.deepEqual([bad.side, bad.buttons, bad.wide], [0, 0, false], `${screen} ${w}x${h}`); assert.ok(bad.areas > 60, `${w}x${h}: ${bad.areas}`); n++; } }
    console.log(`${n} windows from 1920 x 1080 to 320 x 600: nothing cut off, the buttons always in sight`); await done(p);
  },
  async () => { // Changing the theme while the screens are open, and the scene moving.
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.goto(url); const g = p.frameLocator('#frame'); await g.locator('.setup').waitFor({ timeout: 60_000 }); await p.waitForTimeout(800); const f = p.frames().find((x) => x !== p.mainFrame());
    const sky = () => f.evaluate(() => { const c = document.querySelector('.sky'); return [...c.getContext('2d').getImageData(4, c.height - 4, 1, 1).data].slice(0, 3).join(); }), all = () => f.evaluate(() => document.querySelector('.sky').toDataURL()); const light = await sky(), a = await all(); await p.waitForTimeout(300); assert.notEqual(await all(), a, 'snow falls'); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(400); assert.notEqual(await sky(), light);
    const frames = await f.evaluate(() => new Promise((ok) => { let n = 0; const from = performance.now(); const next = () => { n++; if (performance.now() - from > 3000) ok(n / 3); else requestAnimationFrame(next); }; next(); })); console.log(`the theme changes at once; ${frames.toFixed(0)} pictures a second here, without a graphics card and beside other tests`); assert.deepEqual(p.faults, []); await p.close();
  },
];
// Three at a time, so that they do not slow each other down.
// `look.mjs 6` tries only that part.
if (process.argv[2]) parts.splice(0, parts.length, parts[process.argv[2]]);
const next = async () => { for (let part = parts.shift(); part; part = parts.shift()) await part(); };
await Promise.all([next(), next(), next()]);
await browser.close();
