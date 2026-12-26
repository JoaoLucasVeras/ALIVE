// Takes the report's pictures: node docs/approvals/041-opening-story/source/pictures.mjs
// The game and mockup 0.5, whose opening is that of mockup 0.1, go through the same steps.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const walk = async (kind, names, { width = 1280, height = 800, dark = false } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light' }), faults = [], game = kind === 'game'; p.setDefaultTimeout(90_000);
  p.on('pageerror', (e) => faults.push(e.message)); await p.goto(new URL(game ? '../play.html' : '../../../mockups/ALIVE-mockup-0.5.html', import.meta.url).href); await p.addStyleTag({ content: game ? 'form{display:none!important}' : 'form{margin-block-end:0!important}' });
  const g = game ? p.frameLocator('#frame') : p, press = (t) => g.locator('.story').getByText(t, { exact: true }).click({ force: true }), main = () => g.locator('.story .btn.main').click({ force: true });
  // The game's time passes only when asked, 20 pictures a second, so that a slow computer takes the same pictures.
  if (game) { await p.evaluate(() => show('?still')); await p.waitForTimeout(400); await g.locator('.setup').waitFor(); await p.waitForTimeout(800); }
  // Most of the time passes in a small window, which is drawn faster. The last second passes at the right size.
  const step = (s) => p.frames().find((f) => f !== p.mainFrame()).evaluate((s) => pass(s), s);
  const pass = async (s) => { if (!game) return p.waitForTimeout(s * 1000); if (s > 1.5) { await p.setViewportSize({ width: 320, height: 240 }); await p.waitForTimeout(100); await step(s - 1); await p.setViewportSize({ width, height }); await p.waitForTimeout(100); } await step(Math.min(1, s)); };
  const shot = async (moment) => { if (!names[moment]) return; await p.mouse.move(2, 300); await p.screenshot({ path: `${out}/${names[moment]}.jpg`, quality: 80, type: 'jpeg' }); };
  if (game) await g.locator('#worldNumber').fill('482913'); await press('Continue'); if (game) await g.locator('#worldNumber').waitFor({ state: 'detached' }); await press('Start the story'); await pass(8); await shot('walk'); await pass(14.5); await g.locator('#nameText').fill('Stonemere'); await shot('name'); await main(); await pass(3); await shot('smoke'); await pass(4); await g.locator('form.life').waitFor();
  for (const t of ['Mostly build and craft', 'Save for winter', 'Everyone tries new ideas', 'Welcome all']) await press(t); await pass(8); await shot('life'); await main(); await pass(0.5);
  await g.locator('.areas input').nth(2).click({ force: true }); await pass(0.5); await shot('goals'); await main(); await p.waitForTimeout(game ? 2500 : 0); await pass(3.4); await shot('fog'); await pass(4); await shot('done');
  if (names.play) { await main(); await p.waitForTimeout(500); await pass(4); await shot('play'); } assert.deepEqual(faults, []); await p.close();
};
const jobs = [() => walk('game', { walk: 'walk', smoke: 'smoke', life: 'life', goals: 'goals', fog: 'fog', done: 'done', play: 'game' }), () => walk('mockup', { walk: 'mockup-walk', smoke: 'mockup-smoke', life: 'mockup-life', goals: 'mockup-goals', done: 'mockup-done' }),
  () => walk('game', { smoke: 'dark', life: 'dark-life' }, { dark: true }), () => walk('game', { name: 'phone-name', life: 'phone-life', done: 'phone-done' }, { width: 390, height: 844 })];
// `pictures.mjs 2` takes only those of the third walk.
if (process.argv[2]) jobs.splice(0, jobs.length, jobs[process.argv[2]]);
await Promise.all([0, 1].map(async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job(); }));
await browser.close(); console.log('pictures taken');
