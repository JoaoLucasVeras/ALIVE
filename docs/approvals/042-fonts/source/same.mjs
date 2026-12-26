// Puts the game of report 041 with the internet beside this one without it: node docs/approvals/042-fonts/source/same.mjs [folder]
// Both go through the same moments with time standing still. Every pixel must be the same.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), out = process.argv[2];
const url = (path) => new URL(path, import.meta.url).href, BEFORE = url('../../041-opening-story/play.html'), NOW = url('../play.html');
const count = (p, a, b) => p.evaluate(async ([a, b]) => {
  const read = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; };
  const [x, y] = [await read(a), await read(b)]; let n = 0; for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) n++; return n;
}, [a.toString('base64'), b.toString('base64')]);
const totals = { screens: 0, different: 0, offline: 0 };
const run = async ([colorScheme, width, height]) => {
  // The game before with the internet, this one without it, and the game before without it.
  const three = await Promise.all([[BEFORE, false], [NOW, true], [BEFORE, true]].map(async ([address, offline]) => {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme }), p = await context.newPage(); p.setDefaultTimeout(60_000); p.on('pageerror', (e) => console.log('FAULT', e.message));
    if (offline) await context.route(/^https?:/, (route) => route.abort()); await p.goto(address); await p.addStyleTag({ content: 'form{display:none!important}' }); return p;
  }));
  const each = (what) => Promise.all(three.map((p) => what(p, p.frameLocator('#frame'), p.frames().find((f) => f !== p.mainFrame()))));
  const open = async (asked, wait) => { await each((p) => p.evaluate((a) => show(a), asked)); await each((p, g) => g.locator(wait).first().waitFor()); await three[0].waitForTimeout(2500); };
  const pass = (s) => each((p, g, f) => f.evaluate((s) => pass(s), s)), press = (text) => each((p, g) => g.getByText(text, { exact: true }).first().click({ force: true })), main = () => each((p, g) => g.locator('.btn.main').click({ force: true }));
  const check = async (what) => {
    await each(async (p, g, f) => { await p.mouse.move(2, 2); await f.evaluate(() => document.activeElement?.blur()); }); await pass(0.1); await three[0].waitForTimeout(300);
    const shots = await Promise.all(three.map((p) => p.screenshot())), [now, off] = [await count(three[0], shots[0], shots[1]), await count(three[0], shots[0], shots[2])];
    totals.screens++; if (now) totals.different++; if (off) totals.offline++; console.log(colorScheme, width, what, `now ${now} pixels differ, before without internet ${off}`);
    if (out) shots.forEach((s, i) => writeFileSync(`${out}/${colorScheme}-${width}-${what.replaceAll(' ', '-')}-${['before', 'now', 'before-offline'][i]}.png`, s));
  };
  await open('?still', '.setup'); await each((p, g) => g.locator('#worldNumber').fill('482913')); await check('setup world'); await press('Continue'); await check('setup goals'); await press('Start the story'); await pass(4); await check('story line'); await pass(20); await each((p, g) => g.locator('#nameText').fill('Stonemere')); await check('name');
  await main(); await pass(8); await check('way of life'); await main(); await pass(1); await check('priorities'); await main(); await three[0].waitForTimeout(3000); await pass(9); await check('begins'); await main(); await three[0].waitForTimeout(800); await pass(2); await check('game');
  await open('?sample&still', 'canvas'); await pass(2); await check('mockup camp'); await open('?towns&still', 'canvas'); await pass(2); await check('villages and towns');
  for (const p of three) await p.context().close();
};
// `same.mjs folder 2` does only the third of these.
for (const at of [['light', 1280, 800], ['dark', 1280, 800], ['light', 390, 844], ['dark', 390, 844]].filter((_, i) => !process.argv[3] || i === Number(process.argv[3]))) await run(at);
await browser.close(); console.log(JSON.stringify(totals));
