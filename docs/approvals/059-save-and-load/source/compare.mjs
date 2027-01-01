// Lays the game's own screens over the approved mockup, pixel by pixel: node docs/approvals/059-save-and-load/source/compare.mjs [folder for differences]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const at = (path) => new URL(path, import.meta.url), { chromium } = createRequire(import.meta.url)('playwright'), client = at('../../../../game/apps/client/src/');
const code = (await build({ entryPoints: [fileURLToPath(at('compare.ts'))], bundle: true, nodePaths: [fileURLToPath(at('../../../../game/node_modules'))], format: 'iife', target: 'es2022', write: false, jsx: 'automatic', jsxImportSource: 'preact' })).outputFiles[0].text;
const mockup = readFileSync(at('../mockup/saves.html'), 'utf8'), fonts = mockup.match(/@font-face\s*{[^}]*}/g).join('');
const css = ['style', 'panels/panels', 'panels/settlement', 'panels/guidance', 'panels/advisors', 'panels/new-game', 'panels/story', 'panels/saves'].map((name) => readFileSync(new URL(`${name}.css`, client), 'utf8')).join('');
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${fonts}${css}</style></head><body><div id="panels"></div><script>${code.replaceAll('</script', '<\\/script')}</script></body></html>`;
/** On one plain ground, without what the map shows through. */
const plain = '.panel,.saves,.life{background:var(--ui-solid)!important;backdrop-filter:none!important;box-shadow:none!important;border-radius:0!important}', browser = await chromium.launch();
const PARTS = { game: '.top', saves: '.saves', refused: '.saves', back: '.back', full: '.unsaved', broke: '.broke' };
await Promise.all([['light', 1280], ['dark', 1280], ['light', 390]].map(async ([theme, width]) => {
  const options = { viewport: { width, height: 1000 }, colorScheme: theme, deviceScaleFactor: 1 }, mock = await browser.newPage(options); await mock.goto(at('../mockup/saves.html').href);
  const inner = await mock.evaluate(() => { const { clientWidth: width, clientHeight: height } = document.getElementById('stage'); return { width, height }; }), real = await browser.newPage({ ...options, viewport: inner });
  await real.setContent(html); for (const p of [mock, real]) { await p.addStyleTag({ content: plain }); await p.evaluate(() => document.fonts.ready); }
  // The heading grows with the window, and the mockup's stage is a little narrower than its window.
  await mock.addStyleTag({ content: `.back h2{font-size:clamp(20px,${inner.width * 0.02}px,26px)!important}` });
  for (const [view, part] of Object.entries(PARTS)) {
    await mock.click(`[data-view=${view}]`); await real.evaluate((v) => show(v), view);
    for (const p of [mock, real]) { await p.mouse.move(2, 2); await p.waitForTimeout(250); await p.evaluate((v) => { document.activeElement?.blur(); if (v === 'refused') { const e = document.querySelector('.list'); e.scrollTop = e.scrollHeight; } }, view); await p.waitForTimeout(150); }
    const [a, b] = await Promise.all([mock, real].map((p) => p.locator(part).screenshot()));
    const diff = await mock.evaluate(async (two) => { const [x, y] = await Promise.all(two.map(async (t) => { const i = new Image(); i.src = `data:image/png;base64,${t}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); })); if (x.width !== y.width || x.height !== y.height) return `${x.width}x${x.height} against ${y.width}x${y.height}:`; let n = 0; for (let i = 0; i < x.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x.data[i + k] - y.data[i + k]) > 2)) n += 1; return n; }, [a, b].map((s) => s.toString('base64')));
    console.log(theme, width, view, diff, 'pixels differ'); if (theme === 'light' && width > 860 && view === 'saves') { writeFileSync(at('../screen-mockup.png'), a); writeFileSync(at('../screen-game.png'), b); }
    if (diff !== 0 && process.argv[2]) { writeFileSync(`${process.argv[2]}/${theme}${width}-${view}-a.png`, a); writeFileSync(`${process.argv[2]}/${theme}${width}-${view}-b.png`, b); }
  }
}));
await browser.close();
