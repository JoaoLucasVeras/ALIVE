// Compares both screens with mockup 0.5, pixel by pixel: node docs/approvals/040-new-game/source/compare.mjs
// Every choice is open in both, and both show the same world number. The card is compared alone, because the
// mountains behind it have had other artwork since report 036.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
const mockupUrl = new URL('../../../mockups/ALIVE-mockup-0.5.html', import.meta.url).href, playUrl = new URL('../play.html', import.meta.url).href;
const diff = (p, a, b) => p.evaluate(async ([a, b]) => {
  const read = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); };
  const [x, y] = [await read(a), await read(b)]; if (x.width !== y.width || x.height !== y.height) return { sizes: [x.width, x.height, y.width, y.height] };
  let any = 0, clear = 0; for (let i = 0; i < x.data.length; i += 4) { const d = Math.max(...[0, 1, 2].map((k) => Math.abs(x.data[i + k] - y.data[i + k]))); if (d > 0) any++; if (d > 40) clear++; } return { any, clear, of: x.data.length / 4 };
}, [a.toString('base64'), b.toString('base64')]);

await Promise.all(['light', 'dark'].flatMap((colorScheme) => [[1280, 800], [390, 844]].map(async ([width, height]) => {
  const at = { viewport: { width, height }, colorScheme, reducedMotion: 'reduce' }, [m, g] = await Promise.all([browser.newPage(at), browser.newPage(at)]);  for (const p of [m, g]) p.setDefaultTimeout(8000);
  await m.goto(mockupUrl); await g.goto(playUrl); await g.addStyleTag({ content: 'form{display:none!important}' }); await g.evaluate(() => show('?later'));
  // Without its own doctype the mockup gets an old browser margin under the card. Its online page never had it.
  await m.addStyleTag({ content: 'form{margin-block-end:0!important}#toMid{visibility:hidden}' });
  const game = g.frameLocator('#frame'); await game.locator('.setup').waitFor({ timeout: 60_000 }); await g.waitForTimeout(1500); await game.locator('#worldNumber').fill('482913');
  const frame = g.frames().find((f) => f !== g.mainFrame()), both = [m, game];
  const check = async (what) => {
    await m.mouse.move(5, 5); await g.mouse.move(5, 5); for (const p of [m, frame]) await p.evaluate(() => { document.activeElement?.blur(); document.querySelector('.areas').scrollTop = 0; }); await m.waitForTimeout(250);
    const boxes = await Promise.all(both.map((p) => p.locator('.setup').boundingBox())); const off = ['x', 'y', 'width', 'height'].map((k) => Math.abs(boxes[0][k] - boxes[1][k]));
    const shots = await Promise.all(both.map((p) => p.locator('.setup').screenshot())); const found = await diff(m, ...shots); if (process.argv[2]) { const { writeFileSync } = await import('node:fs'); shots.forEach((shot, i) => writeFileSync(`${process.argv[2]}/${colorScheme}-${width}-${what}-${i ? 'game' : 'mockup'}.png`, shot)); } console.log(colorScheme, width, what, 'moved', Math.max(...off), JSON.stringify(found));
  };
  await check('world');
  for (const p of both) { await p.getByText('Large', { exact: true }).click({ force: true }); await p.getByText('Islands', { exact: true }).click({ force: true }); await p.getByText('Fierce', { exact: true }).click({ force: true }); await p.getByRole('button', { name: 'Less: rivals' }).click(); await p.getByRole('switch').click({ force: true }); } await check('world, changed');
  for (const p of both) await p.getByText('Continue').click({ force: true }); await check('goals');
  for (const p of both) { await p.getByText('Long', { exact: true }).click({ force: true }); await p.getByRole('switch', { name: 'Influence' }).click({ force: true }); await p.getByRole('button', { name: 'More: people' }).click(); await p.getByRole('switch', { name: 'Rivals can win too' }).click({ force: true }); } await check('goals, changed');
  for (const p of both) for (const way of ['Prosperity', 'Knowledge', 'Conquest', 'Conquest']) await p.getByRole('switch', { name: way }).click({ force: true }); await check('last way refused');
  assert.equal(await game.getByRole('switch', { name: 'Conquest' }).isChecked(), true);
})));
await browser.close();
