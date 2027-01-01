// Compares the game with the approved mockup, pixel by pixel, at the same moments: node docs/approvals/054-living-map/source/compare.mjs [folder for the pictures]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const file = (path) => fileURLToPath(new URL(path, import.meta.url)), folder = process.argv[2], [W, H] = [900, 640];
const { outputFiles } = await build({ entryPoints: [file('compare.ts')], bundle: true, format: 'esm', target: 'es2022', write: false, nodePaths: [file('../../../../game/node_modules')] });
const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
const SIZE = `#map{position:fixed!important;left:0;top:0;width:${W}px!important;height:${H}px!important;z-index:9999}`;
/** Time passes only when asked, in pictures of 50 thousandths of a second. */
const slow = () => { let waiting = [], now = 1000; globalThis.requestAnimationFrame = (f) => waiting.push(f); globalThis.cancelAnimationFrame = () => {}; globalThis.frames = (n) => { for (let i = 0; i < n; i++) { now += 50; const all = waiting; waiting = []; for (const f of all) f(now); } }; };
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const LOOKS = [['camp', 0, 0, 2.3], ['village', 1, 0, 1.9], ['village', 1, 1, 1.9], ['village', 1, 2, 1.9], ['village', 1, 3, 1.9], ['hills', 2, 3, 1.6]];
const PARTS = [[false, LOOKS.slice(0, 3)], [false, [LOOKS[3], LOOKS[4], LOOKS[5]]], [false, [['carts', 0, 2, 1.45], ['regional', 1, 2, 0.95]]], [true, [LOOKS[1], LOOKS[4]]]];
const client = new URL('../../../../game/apps/client/src/', import.meta.url), fonts = readFileSync(new URL('fonts/fonts.css', client), 'utf8').replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
await Promise.all(PARTS.map(async ([dark, looks]) => {
  const pages = await Promise.all(['mockup', 'game'].map(async (who) => {
    const p = await browser.newPage({ viewport: { width: W, height: H }, colorScheme: dark ? 'dark' : 'light' }); p.on('pageerror', (e) => console.error(who, e.message)); await p.addInitScript(slow);
    if (who === 'mockup') { await p.goto(new URL('../mockup/living.html', import.meta.url).href); await p.addStyleTag({ content: `${SIZE}#map>:not(canvas){display:none!important}` }); }
    else { await p.goto('about:blank'); await p.setContent(`<!doctype html><html><head><style>${fonts}html,body{margin:0}${SIZE}</style></head><body><div id="map"></div><script type="module">${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></body></html>`); }
    await p.waitForFunction(() => globalThis.ready); await p.evaluate(() => { dispatchEvent(new Event('resize')); }); await p.waitForTimeout(300); await p.evaluate(() => { frames(2); }); return p;
  }));
  const both = (f, arg) => Promise.all(pages.map((p, i) => p.evaluate(f, [i, arg])));
  let season = 0, carts = false;
  for (const [what, home, wanted, zoom] of looks) {
    if (wanted !== season) { season = wanted; await both(([i, [n, name]]) => { if (i) globalThis.season(n); else document.getElementById(name).click(); frames(210); }, [season, SEASONS[season]]); }
    if (what === 'carts' && !carts) { carts = true; await both(([i]) => { if (i) wheel(); else document.getElementById('wheel').click(); frames(4); }); }
    await both(([, [h, z]]) => { goHome(h, z); frames(40); }, [home, zoom]);
    const shots = await Promise.all(pages.map((p) => p.screenshot({ clip: { x: 0, y: 0, width: W, height: H } }))), name = `${what}-${SEASONS[season].toLowerCase()}${dark ? '-dark' : ''}`;
    const r = await pages[1].evaluate(async (urls) => { const [a, b] = await Promise.all(urls.map(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; })); let some = 0, clear = 0, sum = 0; for (let k = 0; k < a.length; k += 4) { const d = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2])); sum += d; if (d > 2) some++; if (d > 24) clear++; } const n = a.length / 4; return { some: (some / n) * 100, clear: (clear / n) * 100, mean: sum / n }; }, shots.map((s) => `data:image/png;base64,${s.toString('base64')}`));
    console.log(`${name}: ${r.some.toFixed(2)} of 100 pixels differ at all, ${r.clear.toFixed(2)} clearly; on average ${r.mean.toFixed(2)} of 255`);
    if (folder) ['mockup', 'game'].forEach((who, i) => writeFileSync(`${folder}/${name}-${who}.png`, shots[i]));
  }
  await Promise.all(pages.map((p) => p.close()));
}));
await browser.close();
