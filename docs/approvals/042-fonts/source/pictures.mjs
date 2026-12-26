// Takes the report's pictures: FONTCONFIG_FILE=…/fonts.conf node docs/approvals/042-fonts/source/pictures.mjs
// "Before" is the game of report 041 without the internet. The mockup has the internet, and this game has not.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), out = fileURLToPath(new URL('..', import.meta.url));
const NOW = '../play.html', BEFORE = '../../041-opening-story/play.html', MOCKUP = '../../../mockups/ALIVE-mockup-0.5.html';
const walk = async (path, names, { width = 1280, height = 800, dark = false, name = 'Stonemere' } = {}) => {
  const mockup = path === MOCKUP, context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light' }), p = await context.newPage(), faults = []; p.setDefaultTimeout(90_000); p.on('pageerror', (e) => faults.push(e.message));
  if (!mockup) await context.route(/^https?:/, (route) => route.abort()); await p.goto(new URL(path, import.meta.url).href); await p.addStyleTag({ content: mockup ? 'form{margin-block-end:0!important}' : 'form{display:none!important}' });
  const g = mockup ? p : p.frameLocator('#frame'), press = (t) => g.getByText(t, { exact: true }).first().click({ force: true }), main = () => g.locator('.story .btn.main').click({ force: true });
  if (!mockup) { await p.evaluate(() => show('?still')); await p.waitForTimeout(400); await g.locator('.setup').waitFor(); await p.waitForTimeout(800); await g.locator('#worldNumber').fill('482913'); }
  const step = (s) => p.frames().find((f) => f !== p.mainFrame()).evaluate((s) => pass(s), s);
  const pass = async (s) => { if (mockup) return p.waitForTimeout(s * 1000); if (s > 1.5) { await p.setViewportSize({ width: 320, height: 240 }); await p.waitForTimeout(100); await step(s - 1); await p.setViewportSize({ width, height }); await p.waitForTimeout(100); } await step(Math.min(1, s)); };
  const shot = async (moment) => { if (!names[moment]) return; await p.mouse.move(2, 300); await p.screenshot({ path: `${out}/${names[moment]}.jpg`, quality: 82, type: 'jpeg' }); };
  await pass(3); await shot('setup'); await press('Continue'); await p.waitForTimeout(500); await shot('goals'); if (!(names.life || names.game || names.name)) return p.close();
  await press('Start the story'); await pass(22.5); await g.locator('#nameText').fill(name); await shot('name'); await main(); await pass(7); await g.locator('form.life').waitFor(); await pass(1); await shot('life'); if (!names.game) return p.close();
  await main(); await pass(0.5); await main(); await p.waitForTimeout(2500); await pass(8); await main(); await p.waitForTimeout(500); await pass(4); await shot('game'); assert.deepEqual(faults, []); await p.close();
};
const jobs = [() => walk(NOW, { setup: 'setup', life: 'life', game: 'game' }), () => walk(BEFORE, { life: 'before-life', game: 'before-game' }), () => walk(MOCKUP, { setup: 'mockup-setup', life: 'mockup-life' }),
  () => walk(NOW, { setup: 'dark-setup', game: 'dark' }, { dark: true }), () => walk(NOW, { name: 'phone-name', life: 'phone-life', game: 'phone-game' }, { width: 390, height: 844, name: 'Łódź' })];
await Promise.all([0, 1, 2].map(async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job(); }));
await browser.close(); console.log('pictures taken');
// The two pictures from close by, before-close and close, are cut out of before-life and life.
