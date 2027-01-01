// Lays the game's own panel over the approved mockup, pixel by pixel: node docs/approvals/057-guidance-panel/source/compare.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), at = (path) => new URL(path, import.meta.url), browser = await chromium.launch(), out = fileURLToPath(at('..'));
// For the mockup's example of a later version, the same game with two priorities that count.
const html = readFileSync(at('../play.html'), 'utf8'), later = html.replace(/FOLLOWED_FOCUS ?= ?\[\]/, 'FOLLOWED_FOCUS=[\\"expansion\\",\\"exploration\\"]'); assert.notEqual(later, html);
const file = join(mkdtempSync(join(tmpdir(), 'alive-')), 'later.html'); writeFileSync(file, later);
/** The whole panel, on one plain ground, without what the map shows through it. */
const plain = '#guidance{display:block!important;max-height:none!important;height:auto!important;mask-image:none!important;background:var(--ui-solid)!important;backdrop-filter:none!important;box-shadow:none!important;top:0!important}#stage{height:1100px!important}.advisors,.top,.toggles,.mini,#settlement{visibility:hidden!important}';
const left = async (game, n) => { while (!new RegExp(`\\b${n} days left`).test(await game.locator('#guidance').innerText())) await game.locator('#guidance').page().waitForTimeout(30); };
const ACTS = {
  first: async () => {},
  changed: async (p, g) => { await g.locator('#life-food').selectOption('0'); },
  halfway: async (p, g, stop) => { await g.locator('#life-food').selectOption('0'); await stop(1); await left(g, 9); await stop(0); },
  priority: async (p, g) => { await g.getByRole('group', { name: 'Expansion focus' }).getByText('High').click(); },
  later: async () => {},
};
const compare = async ([state, theme, width]) => {
  const options = { viewport: { width, height: 1100 }, colorScheme: theme }, mock = await browser.newPage(options), real = await browser.newPage(options);
  await mock.goto(at('../mockup/guidance.html').href); await mock.addStyleTag({ content: plain }); await mock.click(`[data-state=${state}]`); await mock.evaluate(() => { document.fonts.ready; document.activeElement?.blur(); });
  await real.goto(state === 'later' ? pathToFileURL(file).href : at('../play.html').href); await real.addStyleTag({ content: 'form,#why{display:none!important}' }); const g = real.frameLocator('#frame'); await g.locator('.top').waitFor();
  const stop = (n) => g.locator('.clock .seg button').nth(n).evaluate((b) => b.click()); await stop(0); await real.frames().find((f) => f !== real.mainFrame()).addStyleTag({ content: plain }); await ACTS[state](real, g, stop); await real.waitForTimeout(500); await g.locator('body').evaluate(() => document.activeElement?.blur()); await real.mouse.move(width - 5, 1090); await mock.mouse.move(5, 5);
  const [a, b] = await Promise.all([mock.locator('#guidance').screenshot(), g.locator('#guidance').screenshot()]);
  const diff = await mock.evaluate(async (two) => { const [x, y] = await Promise.all(two.map(async (t) => { const i = new Image(); i.src = `data:image/png;base64,${t}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); })); if (x.width !== y.width || x.height !== y.height) return `${x.width}x${x.height} against ${y.width}x${y.height}`; let n = 0; for (let i = 0; i < x.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x.data[i + k] - y.data[i + k]) > 2)) n += 1; return n; }, [a, b].map((s) => s.toString('base64')));
  console.log(theme, width, state, diff, 'pixels differ'); if (theme === 'light' && width > 860 && state === 'halfway') { writeFileSync(`${out}/panel-mockup.png`, a); writeFileSync(`${out}/panel-game.png`, b); } if (diff !== 0) { writeFileSync(`/tmp/m/d-${state}-a.png`, a); writeFileSync(`/tmp/m/d-${state}-b.png`, b); }
  await mock.close(); await real.close();
};
for (const jobs of [['light', 1280], ['dark', 1280], ['light', 390]]) await Promise.all(Object.keys(ACTS).map((state) => compare([state, ...jobs])));
await browser.close();
