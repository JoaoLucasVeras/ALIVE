// Puts the opening beside the mockup, at the same moments with time standing still: node docs/approvals/041-opening-story/source/compare.mjs [folder]
// Mockup 0.5 is used, because it has the same setup screens before the unchanged opening of mockup 0.1.
// Trees, hills and mountains are left out of both, as their art was chosen later (report 036).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), out = process.argv[2];
// The mockup, without its trees and mountains, and with time that passes only when `pass` is called, 20 pictures a second.
const HOOK = "T.forEach((h) => { h.trees = []; h.peaks = []; }); tree = () => {}; const real = draw; let now = last; draw = () => {}; storyClock = 0; globalThis.pass = (s) => { for (let i = 0; i < s * 20; i++) real((now += 50)); }; ";
const mockup = readFileSync(new URL('../../../mockups/ALIVE-mockup-0.5.html', import.meta.url), 'utf8').replace(/\}\)\(\);\s*<\/script>\s*$/, () => `${HOOK}})();</script>`), playUrl = new URL('../play.html', import.meta.url).href;
const diff = (p, a, b) => p.evaluate(async ([a, b]) => {
  const read = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); };
  const [x, y] = [await read(a), await read(b)]; if (x.width !== y.width || x.height !== y.height) return { sizes: [x.width, x.height, y.width, y.height] };
  let clear = 0, sum = 0; for (let i = 0; i < x.data.length; i += 4) { const d = Math.max(...[0, 1, 2].map((k) => Math.abs(x.data[i + k] - y.data[i + k]))); sum += d; if (d > 40) clear++; } return { clear: ((clear * 400) / x.data.length).toFixed(3) + '%', average: ((sum * 4) / x.data.length).toFixed(2) };
}, [a.toString('base64'), b.toString('base64')]);

// `compare.mjs folder 2` does only the third of these.
const wanted = [['light', 1280, 800], ['dark', 1280, 800], ['light', 390, 844], ['dark', 390, 844]].filter((_, i) => !process.argv[3] || i === Number(process.argv[3]));
await Promise.all(wanted.map(async ([colorScheme, width, height]) => {
  const at = { viewport: { width, height }, colorScheme }, [m, g] = await Promise.all([browser.newPage(at), browser.newPage(at)]);
  for (const p of [m, g]) { p.setDefaultTimeout(15_000); p.on('pageerror', (e) => console.log('FAULT', e.message)); }
  await m.setContent(mockup); await m.addStyleTag({ content: 'form{margin-block-end:0!important}#toMid{visibility:hidden}' });
  await g.goto(playUrl); await g.addStyleTag({ content: 'form{display:none!important}' }); await g.evaluate(() => show('?bare'));
  const inside = g.frameLocator('#frame'); await inside.locator('.setup').waitFor({ timeout: 60_000 }); await g.waitForTimeout(1500);
  const frame = g.frames().find((f) => f !== g.mainFrame()), both = [m, inside], pages = [m, frame];
  const pass = (s) => Promise.all(pages.map((p) => p.evaluate((s) => pass(s), s)));
  const check = async (what, part) => {
    await m.mouse.move(2, 2); await g.mouse.move(2, 2); for (const p of pages) await p.evaluate(() => document.activeElement?.blur());
    const shots = await Promise.all(both.map((p, i) => (part ? p.locator(part).screenshot() : [m, g][i].screenshot()))), found = await diff(m, ...shots);
    if (out) shots.forEach((shot, i) => writeFileSync(`${out}/${colorScheme}-${width}-${what}-${i ? 'game' : 'mockup'}.png`, shot));
    console.log(colorScheme, width, what, JSON.stringify(found));
  };
  const press = async (text) => { for (const p of both) await p.locator('.story').getByText(text, { exact: true }).click({ force: true }); }, main = async () => { for (const p of both) await p.locator('.story .btn.main').click({ force: true }); };
  await press('Continue'); await press('Start the story');
  await pass(3); await check('line 1'); await pass(3.5); await check('line 2'); await pass(5); await check('line 3'); await pass(5); await check('line 4'); await pass(4); await check('name');
  for (const p of both) await p.locator('#nameText').fill('  Stone   mere '); await main(); await pass(3); await check('smoke'); await pass(3); await pass(6); await check('life'); await check('life card', '.life');
  for (const [name, picks] of [['a', ['Mostly gather food', 'Save for winter', 'Let forests regrow', 'Elders teach the young', 'Welcome all', 'Share what we know']], ['b', ['Mostly build and craft', 'Full meals always', 'Take all we can', 'Everyone tries new ideas', 'Keep to ourselves', 'Keep it secret']]]) { for (const t of picks) await press(t); await pass(8); await check(`life ${name}`); await check(`life ${name} card`, '.life'); }
  await main(); await pass(1); await check('goals'); await check('goals card', '.life');
  for (const i of [2, 5, 8]) for (const p of both) await p.locator('.areas input').nth(i).click({ force: true }); await pass(1); await check('goals refused card', '.life');
  await main(); await frame.waitForTimeout(1500); await pass(3); await check('begins', '.words'); await pass(4); await check('done', '.words');
  await m.close(); await g.close();
}));
await browser.close();
