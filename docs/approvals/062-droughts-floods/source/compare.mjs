// Lays the game's drawing over the approved mockup, pixel by pixel: node docs/approvals/062-droughts-floods/source/compare.mjs [folder] [drought|flood]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const at = (path) => new URL(path, import.meta.url), { chromium } = createRequire(import.meta.url)('playwright'), out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const code = (await build({ entryPoints: [fileURLToPath(at('compare.ts'))], bundle: true, format: 'esm', target: 'es2022', write: false, minify: true, nodePaths: [fileURLToPath(at('../../../../game/node_modules'))] })).outputFiles[0].text, browser = await chromium.launch();
const DAYS = { drought: [-3, 2, 9, 17, 21], flood: [-2, 1, 4, 7, 12] };
await Promise.all([['light', 1280], ['dark', 1280], ['light', 390]].map(async ([colorScheme, width]) => {
  const options = { viewport: { width, height: 1000 }, colorScheme, reducedMotion: 'reduce' }, mock = await browser.newPage(options); await mock.goto(at('../mockup/hard-years.html').href); await mock.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 });
  const size = await mock.locator('#map').boundingBox(), real = await browser.newPage({ ...options, viewport: { width: Math.round(size.width), height: Math.round(size.height) } }); real.on('pageerror', (e) => console.log('ERROR', e.message)); await mock.addStyleTag({ content: '#stage>*:not(#map){visibility:hidden!important}' });
  await real.setContent(`<!DOCTYPE html><html><body style="margin:0"><div id="map" style="width:${size.width}px;height:${size.height}px"></div><script type="module">${code.replaceAll('</script', '<\\/script')}</script></body></html>`); await real.waitForFunction(() => globalThis.ready, null, { timeout: 60_000 });
  for (const [kind, days] of Object.entries(DAYS).filter(([kind]) => !process.argv[3] || kind === process.argv[3])) for (const [day, zoom] of [...days.map((d) => [d, 1.45]), [days[2], 0.5]]) {
    await mock.evaluate(([k, d, z]) => { choose(k, 'worst'); set(d); go(z); skip(1); }, [kind, day, zoom]); await real.evaluate(([k, d, z]) => choose(k, d, z), [kind, day, zoom]);
    await mock.waitForFunction(() => !state().busy); await real.waitForFunction(() => !busy()); await mock.waitForTimeout(500); await real.waitForTimeout(500);
    const [a, b] = await Promise.all([mock.locator('#map').screenshot(), real.locator('#map').screenshot()]);
    const [share, box] = await mock.evaluate(async (two) => { const [x, y] = await Promise.all(two.map(async (t) => { const i = new Image(); i.src = `data:image/png;base64,${t}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); })); if (x.width !== y.width || x.height !== y.height) return [`${x.width}x${x.height}/${y.width}x${y.height}`]; let n = 0; const r = [1e9, 1e9, 0, 0]; for (let i = 0; i < x.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x.data[i + k] - y.data[i + k]) > 8)) { n += 1; const q = i / 4, u = q % x.width, v = Math.floor(q / x.width); r[0] = Math.min(r[0], u); r[1] = Math.min(r[1], v); r[2] = Math.max(r[2], u); r[3] = Math.max(r[3], v); } return [((n / (x.width * x.height)) * 100).toFixed(2), r.join()]; }, [a, b].map((s) => s.toString('base64')));
    console.log(colorScheme, width, kind, 'day', day, 'zoom', zoom, share, '% differ', box); if (out) for (const [n, s] of [['mockup', a], ['game', b]]) writeFileSync(`${out}/${colorScheme}${width}-${kind}-${day}-${zoom}-${n}.png`, s);
  }
}));
await browser.close();
