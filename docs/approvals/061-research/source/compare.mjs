// Lays the game's own panel over the approved mockup, pixel by pixel: node docs/approvals/061-research/source/compare.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const at = (path) => new URL(path, import.meta.url), { chromium } = createRequire(import.meta.url)('playwright'), client = at('../../../../game/apps/client/src/');
const code = (await build({ entryPoints: [fileURLToPath(at('compare.ts'))], bundle: true, nodePaths: [fileURLToPath(at('../../../../game/apps/client/node_modules')), fileURLToPath(at('../../../../game/node_modules'))], format: 'iife', target: 'es2022', write: false, jsx: 'automatic', jsxImportSource: 'preact' })).outputFiles[0].text;
const mockup = readFileSync(at('../../058-advisors/mockup/advisors.html'), 'utf8'), fonts = mockup.match(/@font-face\s*{[^}]*}/g).join(''); assert.ok(fonts.length > 1000);
const css = ['style', 'panels/panels', 'panels/settlement', 'panels/guidance', 'panels/advisors'].map((name) => readFileSync(new URL(`${name}.css`, client), 'utf8')).join('');
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fonts}${css}</style></head><body><div id="panels"></div><script>${code.replaceAll('</script', '<\\/script')}</script></body></html>`;
// The real panels are as large as the mockup's stage inside its border.
/** On one plain ground, without what the map shows through it. */
const plain = '#advisors{background:var(--ui-solid)!important;backdrop-filter:none!important;box-shadow:none!important;border-radius:0!important}', browser = await chromium.launch();
await Promise.all([['light', 1180], ['dark', 1180], ['light', 390]].map(async ([theme, width]) => {
  const options = { viewport: { width, height: 1000 }, colorScheme: theme, deviceScaleFactor: 1 }, mock = await browser.newPage(options), real = await browser.newPage({ ...options, viewport: { width: width === 390 ? 348 : 1138, height: width === 390 ? 758 : 798 } });
  await mock.goto(at('../../058-advisors/mockup/advisors.html').href); await real.setContent(html); for (const p of [mock, real]) { await p.addStyleTag({ content: plain }); await p.evaluate(() => document.fonts.ready); }
  for (const state of ['start', 'normal', 'urgent', 'two', 'over', 'later']) {
    await mock.click(`[data-state=${state}]`); await mock.evaluate(() => document.activeElement?.blur()); await mock.mouse.move(2, 2); await real.evaluate((s) => show(s), state); await real.waitForTimeout(250);
    const [a, b] = await Promise.all([mock, real].map((p) => p.locator('#advisors').screenshot()));
    const diff = await mock.evaluate(async (two) => { const [x, y] = await Promise.all(two.map(async (t) => { const i = new Image(); i.src = `data:image/png;base64,${t}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); })); if (x.width !== y.width || x.height !== y.height) return `${x.width}x${x.height} against ${y.width}x${y.height}`; let n = 0; for (let i = 0; i < x.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x.data[i + k] - y.data[i + k]) > 2)) n += 1; return n; }, [a, b].map((s) => s.toString('base64')));
    console.log(theme, width, state, diff, 'pixels differ'); if (theme === 'light' && width > 860 && state === 'two') { writeFileSync(at('../panel-mockup.png'), a); writeFileSync(at('../panel-game.png'), b); } if (diff !== 0 && process.argv[2]) { writeFileSync(`${process.argv[2]}/${theme}${width}-${state}-a.png`, a); writeFileSync(`${process.argv[2]}/${theme}${width}-${state}-b.png`, b); }
  }
}));
await browser.close();
