// Tries the opening story in a browser: node docs/approvals/041-opening-story/source/look.mjs [part]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, browser = await chromium.launch();
const open = async (asked = '', { width = 1280, height = 800, shut, calm = false } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: calm ? 'reduce' : 'no-preference' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.setDefaultTimeout(40_000); p.game = p.frameLocator('#frame');
  // Keeps what the world's thread was asked for and what it says. Can also refuse to make a world, once.
  await p.addInitScript((shut) => { const Real = globalThis.Worker; globalThis.asked = []; globalThis.told = []; globalThis.Worker = class extends Real { constructor(...a) { super(...a); this.addEventListener('message', (e) => globalThis.told.push(e.data)); } postMessage(m) { globalThis.asked.push(m); const bad = shut && m.type === 'start'; shut = shut && !bad; super.postMessage(bad ? { ...m, settings: { ...m.settings, civilisations: 0 } } : m); } }; }, shut);
  await p.goto(url); if (asked) await p.evaluate((a) => show(a), asked); await p.waitForTimeout(300); await p.game.locator(/world=|sample|towns/.test(asked) ? 'canvas' : '.setup').first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(300); return p;
};
const inside = (p) => p.frames().find((f) => f !== p.mainFrame()), starts = (p) => inside(p).evaluate(() => globalThis.asked.filter((m) => m.type === 'start').map((m) => m.settings));
const press = (p, text) => p.game.getByText(text, { exact: true }).click({ force: true }), main = (p) => p.game.locator('.btn.main').click(), see = (p, text) => p.game.getByText(text).first().waitFor();
const story = async (p) => { await press(p, 'Continue'); await press(p, 'Start the story'); await p.game.locator('.story').waitFor(); }, playing = (p) => p.game.locator('.top').waitFor(), done = async (p) => { assert.deepEqual(p.faults, []); await p.close(); };
const since = (from) => ((Date.now() - from) / 1000).toFixed(1), panel = (p) => p.game.locator('#panels').innerText();

const parts = [
  async () => { // Two clicks from the story to the game.
    const p = await open(); await press(p, 'Continue'); await press(p, 'Start the story'); const from = Date.now(); await press(p, 'Skip story'); await main(p); await playing(p); const time = since(from);
    const [asked] = await starts(p); assert.equal(asked.openings.length, 1); assert.equal(asked.openings[0].name, 'Ashvale'); assert.ok(Object.values(asked.openings[0].focus).every((f) => f === 'normal')); assert.ok(Object.values(asked.openings[0].wayOfLife).every((c) => c === 1)); assert.match(await panel(p), /Ashvale/); assert.equal(await inside(p).locator('.sky, .story').count(), 0); assert.equal((await starts(p)).length, 1);
    console.log(`skip: two clicks, and the game ran ${time} seconds after the story opened`); await done(p);
  },
  async () => { // The whole story, by someone who only presses the main button.
    const p = await open(), from = Date.now(); await story(p); await p.game.locator('#nameText').waitFor(); const lines = since(from); await main(p); await p.game.locator('.life').waitFor(); await p.waitForTimeout(4000); await main(p); await see(p, 'What comes first'); await p.waitForTimeout(4000); await main(p); await see(p, 'Start playing');
    // Time stands still until the game begins.
    const days = () => inside(p).evaluate(() => JSON.stringify(globalThis.told.at(-1)).slice(0, 400)); const a = await days(); await p.waitForTimeout(1500); assert.equal(await days(), a); await main(p); await playing(p); console.log(`the whole story: the name after ${lines} seconds, the game after ${since(from)} seconds with 4 seconds for each screen of choices`);
    await p.waitForTimeout(3000); assert.notEqual(await days(), a, 'time goes on in the game'); await done(p);
  },
  async () => { // Only the keyboard, with choices that must reach the world and the panels.
    const p = await open(); await p.game.locator('h2').focus(); await press(p, 'Continue'); await p.game.getByText('Start the story').focus(); await p.keyboard.press('Enter'); await p.game.getByText('Skip story').waitFor(); await p.keyboard.press('Tab'); assert.equal(await inside(p).evaluate(() => document.activeElement.textContent), 'Pause');
    await p.keyboard.press('Enter'); await see(p, 'Play'); const line = await p.game.locator('#storyLine').innerText(); await p.waitForTimeout(7000); assert.equal(await p.game.locator('#storyLine').innerText(), line, 'paused'); await p.keyboard.press('Enter');
    await p.game.locator('#nameText').waitFor(); await p.waitForTimeout(100); assert.equal(await inside(p).evaluate(() => document.activeElement.id), 'nameText'); await p.keyboard.press('Control+A'); await p.keyboard.type('   '); await p.keyboard.press('Enter'); await see(p, 'Type a name, or press Suggest.');
    await p.keyboard.press('Control+A'); await p.keyboard.type('  Zoë & <b>Söhne</b>  of the far north'); assert.ok((await p.game.locator('#nameText').inputValue()).length <= 24); await p.keyboard.press('Enter'); await p.game.locator('.life').waitFor(); await p.waitForTimeout(200); assert.equal(await inside(p).evaluate(() => document.activeElement.tagName), 'H2'); assert.match(await p.game.locator('h2').innerText(), /How will Zoë & <b>Söhne<\/b> of live\?|How will Zoë & <b>Söhne/);
    await p.keyboard.press('Tab'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await see(p, 'What comes first'); await p.waitForTimeout(150); await p.keyboard.press('Tab'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await see(p, 'Start playing'); await p.waitForTimeout(150); await p.keyboard.press('Enter'); await playing(p);
    const [{ openings: [people] }] = await starts(p); assert.equal(Object.values(people.wayOfLife).filter((c) => c !== 1).length, 1); assert.equal(Object.values(people.focus).filter((f) => f === 'high').length, 1); assert.equal(await inside(p).locator('#panels b b').count(), 0); console.log(`keyboard only works; name kept as text: ${people.name}`); await done(p);
  },
  async () => { // Told again: the same world and choices. Back from the priorities keeps the choices.
    const p = await open(); await story(p); await press(p, 'Skip story'); await p.game.locator('#nameText').fill('Fenwatch'); await main(p); await playing(p); await done(p);
    const q = await open('', { calm: true }); await story(q); const lines = Date.now(); await q.game.locator('#nameText').waitFor(); const calm = since(lines); await main(q); await press(q, 'Continue'); await press(q, 'Mostly build and craft'); await main(q); await press(q, 'Back'); assert.ok(await q.game.getByLabel('Mostly build and craft').isChecked()); await main(q); for (const i of [2, 5, 8]) await q.game.locator('.areas input').nth(i).click({ force: true }); assert.match(await q.game.locator('.top2').innerText(), /2 of 2 High/); await main(q); await press(q, 'Watch the story again');
    await press(q, 'Skip story'); await main(q); await playing(q); const [a, b] = await starts(q); assert.deepEqual(a, b); assert.equal((await starts(q)).length, 2); console.log(`without motion the lines take ${calm} seconds; told again, the same world and choices came back`); await done(q);
  },
  async () => { // A world that cannot be made: the player is back at the setup, and can try again.
    const p = await open('', { shut: true }); await p.game.locator('#worldNumber').fill('77'); await story(p); await press(p, 'Skip story'); await main(p); await p.game.getByRole('alert').waitFor(); assert.equal(await p.game.locator('#worldNumber').inputValue(), '77'); await story(p); await press(p, 'Skip story'); await main(p); await playing(p); assert.equal((await starts(p)).length, 2);
    console.log('a world that fails goes back to the setup and says so; the second try works'); await done(p);
    for (const size of ['Small', 'Large']) { const q = await open(); await press(q, size); await story(q); await press(q, 'Skip story'); await main(q); await playing(q); assert.equal((await starts(q))[0].size, size.toLowerCase()); await done(q); } console.log('small and large worlds begin too');
  },
  async () => { // What goes without a story.
    const p = await open(); await press(p, 'Quick start'); await playing(p); assert.equal(await inside(p).locator('.sky, .story').count(), 0); assert.match(await panel(p), /Ashvale/); assert.equal((await starts(p))[0].openings, undefined); await done(p);
    for (const asked of ['?world=7', '?sample', '?towns']) { const q = await open(asked); await q.waitForTimeout(500); assert.equal(await q.game.locator('.setup, .story, .sky').count(), 0); await done(q); } console.log('quick start, ?world=7, ?sample and ?towns tell no story');
  },
  async () => { // Every size of window, on every screen, with the widest name there can be.
    let n = 0; const small = [];
    const sizes = async (p, what) => { for (const w of [1920, 1440, 1280, 1000, 861, 860, 844, 600, 390, 360, 320]) for (const h of w >= 600 ? [1080, 800, 600, 390] : [1080, 800, 600]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(40); n++;
      const bad = await inside(p).evaluate(() => { const areas = document.querySelector('.areas'), out = [...document.querySelectorAll('.story :is(p,button,h2,#nameText)')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || (!e.closest('.areas') && (r.top < 0 || r.bottom > innerHeight)); }).map((e) => e.textContent || e.id); return { out, wide: document.documentElement.scrollWidth > innerWidth || (areas?.scrollWidth ?? 0) > (areas?.clientWidth ?? 0), areas: areas?.clientHeight ?? 999 }; });
      if (bad.out.length || bad.wide || bad.areas < 60) small.push(`${what} ${w}x${h} ${JSON.stringify(bad)}`); } await p.setViewportSize({ width: 1280, height: 800 }); };
    await Promise.all([async () => { const p = await open('', { calm: true }); await story(p); await press(p, 'Pause'); await sizes(p, 'lines'); await press(p, 'Skip story'); await sizes(p, 'name'); await done(p); },
      async () => { const p = await open('', { calm: true }); await story(p); await p.game.locator('#nameText').waitFor(); await p.game.locator('#nameText').fill('W'.repeat(24)); await main(p); await press(p, 'Continue'); await sizes(p, 'way of life'); await main(p); await sizes(p, 'priorities'); await main(p); await see(p, 'Start playing'); await sizes(p, 'last'); await done(p); }].map((f) => f()));
    console.log(`${n} windows: ${small.length} with something cut off`); small.slice(0, 14).forEach((s) => console.log(s));
  },
  async () => { // The theme changes in the middle, and the speed.
    const p = await open(); await story(p); await p.waitForTimeout(1000); const f = inside(p), sky = () => f.evaluate(() => { const c = document.querySelector('.sky'); return [...c.getContext('2d').getImageData(4, c.height - 4, 1, 1).data].slice(0, 3).join(); }), light = await sky(); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(400); assert.notEqual(await sky(), light);
    const speed = () => f.evaluate(() => new Promise((ok) => { let n = 0; const from = performance.now(); const next = () => { n++; if (performance.now() - from > 3000) ok((n / 3).toFixed(0)); else requestAnimationFrame(next); }; next(); }));
    const walk = await speed(); await press(p, 'Skip story'); await main(p); await p.waitForTimeout(1000); const lift = await speed(); await playing(p); await p.waitForTimeout(2500); console.log(`the theme changes at once; pictures a second here, without a graphics card: ${walk} walking, ${lift} while the fog lifts, ${await speed()} in the game`); await done(p);
  },
];
// `look.mjs 6` tries only that part. Otherwise two at a time, so that they do not slow each other down.
if (process.argv[2]) parts.splice(0, parts.length, parts[process.argv[2]]);
const next = async () => { for (let part = parts.shift(); part; part = parts.shift()) await part(); };
await Promise.all([next(), next()]);
await browser.close();
