// Tries the page in a browser and takes the report's pictures: node docs/approvals/059-save-and-load/source/look.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1, before } = {}) => {
  // Each has a browser of its own, without saves.
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); if (before) await c.addInitScript(before);
  const p = await c.newPage(); p.setDefaultTimeout(30_000); p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url);
  const g = (p.game = p.frameLocator('#frame')); p.inside = () => p.frames().find((f) => f.parentFrame()); p.date = () => g.locator('.date').innerText(); p.list = () => g.locator('.list').innerText();
  p.quick = async (pace = 1) => { await g.getByText('Quick start').click(); await g.locator('.top').waitFor(); await p.evaluate((n) => set(n), pace); };
  p.saves = async () => { await g.locator('.toSaves').click(); await g.locator('.saves').waitFor(); }; p.keep = async (name) => { await g.locator('#saveName').fill(name); await g.locator('.now .btn').click(); await g.locator('.list').getByText(name, { exact: true }).waitFor(); };
  p.load = async (name) => { await g.getByLabel(new RegExp(`^Load ${name}`)).click(); await g.locator('.saves').waitFor({ state: 'detached' }); await g.locator('.top').waitFor(); };
  p.bare = async () => { await p.addStyleTag({ content: 'form{display:none!important}' }); await p.waitForTimeout(500); };
  p.fits = async (what, name) => { const r = await p.inside().evaluate((w) => { const b = document.querySelector(w).getBoundingClientRect(); return { box: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight, wide: document.documentElement.scrollWidth <= innerWidth, inside: [...document.querySelectorAll(`${w} button, ${w} input:not([hidden])`)].every((e) => { const a = e.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right; }) }; }, what); assert.ok(Object.values(r).every(Boolean), `${name}: ${JSON.stringify(r)}`); };
  return p;
};
const done = async (p, word, expected = 0) => { assert.equal(p.faults.length, expected, p.faults.join('\n')); await p.context().close(); console.log(word); }, shot = (p, name) => p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }), jobs = [];
const only = process.argv.slice(2), job = (name, work) => (!only.length || only.includes(String(name))) && jobs.push(() => work().catch((e) => { process.exitCode = 1; console.log(`FAILED ${name}: ${e.stack.split('\n').slice(0, 6).join('\n')}`); }));

job('go back', async () => {
  // Save, play on, go back to it. Messages and trends are as they were, and the newer moment is still there to return to.
  const p = await open(), g = p.game; await p.quick(10); await g.locator('#advisors .msg').nth(1).waitFor(); await p.evaluate(() => set(1)); await g.locator('.clock .seg button').nth(2).click(); await p.saves(); const day = await p.date(), news = await g.locator('#advisors').innerText(), top = await g.locator('.top').innerText();
  await p.waitForTimeout(1500); assert.equal(await p.date(), day, 'it waits'); await p.keep('Here'); await p.keyboard.press('Escape'); await g.locator('.saves').waitFor({ state: 'detached' }); await p.evaluate(() => set(10)); await p.waitForTimeout(4000); await p.evaluate(() => set(1)); const later = await p.date(); assert.notEqual(later, day);
  await p.saves(); await p.load('Here'); await g.locator('.clock .seg button').first().click(); const nowDay = await p.date(); assert.ok(Math.abs(Number(nowDay.match(/\d+$/)) - Number(day.match(/\d+$/))) <= 2, `${nowDay} after ${day}`); assert.equal(await g.locator('#advisors .msg').count(), (news.match(/Steward/g) ?? []).length - 1); await p.saves(); assert.match(await p.list(), /Here[\s\S]*Automatic save|Automatic save[\s\S]*Here/);
  assert.equal(await p.inside().evaluate(() => document.querySelectorAll('canvas').length), 2); await done(p, `went back from ${later} to ${nowDay}; ${top.replace(/\n/g, ' ').slice(0, 60)}`);
});
job('close', async () => {
  // Close and come back, twice; then a new game beside it, and the first one again. Another game is saved before it is left.
  const p = await open(), g = p.game; await p.quick(4); await p.waitForTimeout(7000); await p.click('#away'); await g.locator('.back').waitFor(); await p.fits('.back', 'back'); await g.getByText('Go on', { exact: true }).click(); await g.locator('.top').waitFor(); await p.waitForTimeout(6000); await p.click('#away'); await g.locator('.back').waitFor(); assert.match(await g.locator('.back').innerText(), /Saved games \(1\)/, 'one save from leaving is enough');
  await g.getByText('New game', { exact: true }).click(); await p.quick(4); await p.waitForTimeout(3000); await p.saves(); assert.equal(await g.locator('.list h3').count(), 2); await g.locator('.list section').nth(1).getByText('Load', { exact: true }).click(); await g.locator('.saves').waitFor({ state: 'detached' }); await p.saves(); assert.equal(await g.locator('.list li').count(), 2); assert.equal(await g.locator('.list .none').count(), 0); await done(p, 'closed, came back, changed games');
});
job('files', async () => {
  // A file goes out, and into a browser that has no saves. Nonsense is refused, and the game stays.
  const p = await open(), g = p.game; await p.quick(4); await p.waitForTimeout(2500); await p.saves(); await p.keep('Mine'); const [d] = await Promise.all([p.waitForEvent('download'), g.getByLabel(/^Download Mine/).click()]); const file = await d.path(); assert.equal(d.suggestedFilename(), 'Ashvale, year 1.alive-save'); const day = await p.date();
  await g.locator('input[type=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await g.locator('.problem-note').waitFor(); assert.match(await g.locator('.problem-note').innerText(), /not an ALIVE save/); await shot(p, 'refused');
  const q = await open(), h = q.game; await h.getByText('Saved games', { exact: true }).click(); await h.locator('.saves').waitFor(); await h.locator('input[type=file]').setInputFiles({ name: 'x.alive-save', mimeType: '', buffer: readFileSync(file) }); await h.locator('.top').waitFor(); assert.equal((await q.date()).slice(0, 12), day.slice(0, 12)); await done(q, 'a file in another browser'); await done(p, 'files', 1);
});
job('full', async () => {
  const p = await open(), g = p.game; await p.quick(4); await p.waitForTimeout(2000); await p.saves(); await p.keep('Mine'); await p.keyboard.press('Escape'); await p.click('#full'); await p.waitForTimeout(3500); await p.saves(); await g.locator('.now .btn').click(); await g.getByText('Download it instead').waitFor();
  await g.getByLabel(/^Load Mine/).click(); await g.getByText('Load it anyway').click(); await g.locator('.saves').waitFor({ state: 'detached' }); await p.waitForTimeout(1500); await p.inside().evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await g.locator('.unsaved').waitFor(); await p.bare(); await shot(p, 'full'); await done(p, 'full', 3);
});
job('blocked', async () => {
  // A browser that blocks all storage: the game can be played, and says what it cannot do.
  const p = await open({ before: () => { for (const name of ['indexedDB', 'localStorage']) Object.defineProperty(globalThis, name, { get() { throw new DOMException('blocked', 'SecurityError'); } }); } }), g = p.game; await p.quick(4); await p.saves(); assert.match(await g.locator('.saves').innerText(), /does not let the game keep saves/); await g.locator('.now .btn').click(); const [d] = await Promise.all([p.waitForEvent('download'), g.getByText('Download it instead').click()]); assert.ok(d); await done(p, 'blocked', 1);
});
job('stopped', async () => {
  const p = await open(), g = p.game; await p.quick(); await p.waitForTimeout(2500); await p.saves(); await p.keep('Mine'); await p.keyboard.press('Escape'); await p.inside().evaluate(() => WORLD.dispatchEvent(new MessageEvent('message', { data: { type: 'stopped', reason: { message: 'a made-up fault' } } }))); await g.locator('.broke').waitFor(); await g.locator('.broke').getByText('Saved games').click(); assert.equal(await g.locator('.saves .now').count(), 0); await p.load('Mine'); assert.equal(await g.locator('.broke').count(), 0); await p.waitForTimeout(2500); await done(p, 'stopped, and went on from a save');
});
job('keys', async () => {
  // Tab goes round inside the screen, and nothing behind it moves.
  const p = await open(), g = p.game; await p.quick(); await p.saves(); await p.keep('Mine'); const eye = () => p.inside().evaluate(() => [CAMERA.x, CAMERA.y, CAMERA.zoom].join()), was = await eye(), seen = new Set(); await p.inside().evaluate(() => document.querySelector('.saves h2').focus());
  for (let i = 0; i < 24; i += 1) { await p.keyboard.press('Tab'); const at = await p.inside().evaluate(() => { const e = document.activeElement; return e.closest('.saves') ? e.getAttribute('aria-label') ?? e.textContent ?? e.id : 'OUTSIDE'; }); assert.notEqual(at, 'OUTSIDE'); seen.add(at); } assert.ok(seen.size >= 8, [...seen].join()); await p.inside().evaluate(() => document.querySelector('.saves h2').focus()); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('+'); await p.waitForTimeout(300); assert.equal(await eye(), was); await p.keyboard.press('Escape'); await p.waitForTimeout(200); assert.match(await p.inside().evaluate(() => document.activeElement.className), /toSaves/); await done(p, `keys reach ${seen.size} things`);
});
for (const [width, height] of [[320, 640], [390, 844], [900, 1000], [1920, 1080], [1280, 620]]) job(width, async () => { const p = await open({ width, height }); await p.bare(); await p.quick(); await p.saves(); await p.keep('A name that is as long as names may be he'.slice(0, 40)); await p.fits('.saves', width); await done(p, `${width} × ${height} fits`); });
for (const [name, set] of [['light', {}], ['dark', { dark: true }], ['phone', { width: 390, height: 844, scale: 2 }]]) job(name, async () => { const p = await open({ scale: 1.5, ...set }); await p.bare(); await p.quick(10); await p.waitForTimeout(5000); await p.saves(); await p.keep('First summer'); await p.keyboard.press('Escape'); await p.waitForTimeout(6500); await p.evaluate(() => document.getElementById('away').click()); await p.game.locator('.back').waitFor(); await p.waitForTimeout(600); await shot(p, `back-${name}`); await p.game.getByText('Go on', { exact: true }).click(); await p.game.locator('.top').waitFor(); await p.waitForTimeout(1500); await p.saves(); await p.keep('Before winter'); await p.waitForTimeout(300); await shot(p, name); await done(p, name); });
setTimeout(() => { console.log('took too long'); process.exit(1); }, 100_000).unref();
// A few at a time, as each draws a map.
await Promise.all([1, 2, 3, 4].map(async () => { for (let next; (next = jobs.shift()); ) await next(); })); await browser.close();
