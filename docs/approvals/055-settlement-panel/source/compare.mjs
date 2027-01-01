// Compares the game's panel with the approved mockup, point by point: node docs/approvals/055-settlement-panel/source/compare.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';
const { chromium } = createRequire(import.meta.url)('playwright'), here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), css = (p) => readFileSync(new URL(p, client), 'utf8');
const bundle = async (name, more) => (await build({ entryPoints: [fileURLToPath(new URL(name, here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))], ...more })).outputFiles[0].text;
const made = join(tmpdir(), 'alive-days.mjs'); writeFileSync(made, await bundle('compare-days.ts', { platform: 'node' }));
const { days } = await import(pathToFileURL(made).href);
const fonts = css('fonts/fonts.css').replace(/url\('\.\/(.+?)'\)/g, (_, n) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${n}`, client)).toString('base64')})`), file = join(tmpdir(), 'alive-compare.html');
writeFileSync(file, `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${fonts}${css('style.css')}${css('panels/panels.css')}${css('panels/settlement.css')}</style><body><div id="panels"></div><script type="module">${(await bundle('compare.ts', { define: { DAYS: JSON.stringify(days) } })).replaceAll('</script', '<\\/script')}</script>`);
const browser = await chromium.launch(), plain = '*{transition:none!important}body,#stage,main{background:#888!important}#map,#date{display:none!important}#panels .panel#settlement{max-height:none!important;backdrop-filter:none!important;mask-image:none!important;box-shadow:none!important;position:absolute!important;top:0!important;bottom:auto!important;right:0!important;display:block!important;width:318px!important}#stage{height:1200px!important;border:0!important;border-radius:0!important;transform:none!important}#panels{height:1200px;background:#888!important}';
for (const theme of ['light', 'dark']) {
  const open = async (url) => { const p = await browser.newPage({ viewport: { width: 1280, height: 1250 }, colorScheme: theme, deviceScaleFactor: Number(process.argv[3] ?? 1) }); await p.goto(url); await p.addStyleTag({ content: plain }); await p.evaluate(() => document.fonts.ready); return p; };
  const [mock, game] = [await open(new URL('../mockup/panel.html', here).href), await open(pathToFileURL(file).href)];
  for (const name of Object.keys(days)) {
    await mock.click(`[data-place=${name}]`); await game.evaluate((n) => show(n), name);
    const grab = async (p) => { const box = await p.evaluate(() => { const r = document.getElementById('settlement').getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; }); return { box, png: (await p.screenshot({ fullPage: true, clip: box })).toString('base64') }; };
    const [a, b] = [await grab(mock), await grab(game)], far = await mock.evaluate(async ([one, two]) => { const read = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); }; const [p, q] = [await read(one), await read(two)]; if (p.width !== q.width || p.height !== q.height) return `sizes ${p.width}x${p.height} and ${q.width}x${q.height}`; let n = 0, top = Infinity, low = 0; for (let i = 0; i < p.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(p.data[i + k] - q.data[i + k]) > 8)) { n++; const y = Math.floor(i / 4 / p.width); top = Math.min(top, y); low = Math.max(low, y); } return `${n} of ${p.width * p.height} points differ${n ? `, from line ${top} to ${low}` : ''}`; }, [a.png, b.png]);
    if (process.argv[2]) for (const [who, { png }] of [['mockup', a], ['game', b]]) writeFileSync(`${process.argv[2]}/${theme}-${name}-${who}.png`, Buffer.from(png, 'base64')); console.log(theme, name, far);
  }
}
await browser.close();
