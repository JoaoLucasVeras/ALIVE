// Lays the game's own drawing over the approved mockup, pixel by pixel, with time frozen: node docs/approvals/066-villages-on-their-land/source/compare.mjs
// Both show the village of the mockup after the famine, in look 1. The mockup page stays as Lucas approved it.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const { chromium } = createRequire(import.meta.url)('playwright'), file = (path) => fileURLToPath(new URL(path, import.meta.url)), approved = readFileSync(file('../mockup/empty-land.html'), 'utf8');
// The same page, with nothing of the mockup's own drawings: no sprites, no plants, no openings in the game's code.
const plain = { name: 'plain', setup(b) {
  b.onLoad({ filter: /mockup.land\.ts$/ }, () => ({ loader: 'ts', contents: "import { Container } from 'pixi.js'; export class Overgrown { root = new Container(); show() {} animate() {} }" }));
  b.onLoad({ filter: /mockup.main\.ts$/ }, ({ path }) => ({ loader: 'ts', contents: readFileSync(path, 'utf8').replace('cards(); press();', 'press();') }));
  // Since the mockup, houses also stand farther out when all land is full. That is new, so it is left out of the comparison.
  b.onLoad({ filter: /render.settlement-layout\.ts$/ }, ({ path }) => ({ loader: 'ts', contents: readFileSync(path, 'utf8').replace('const BEYOND = 100;', 'const BEYOND = IN_REGION;') }));
} };
const code = (await build({ entryPoints: [file('../mockup/main.ts')], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, plugins: [plain], nodePaths: [file('../../../../game/node_modules')] })).outputFiles[0].text;
const start = approved.indexOf('<script type="module">'), page = join(tmpdir(), 'alive-066-game.html');
writeFileSync(page, `${approved.slice(0, start)}<script type="module">${code.replaceAll('</script', '<\\/script')}</script></body></html>`);

const browser = await chromium.launch(), take = async (url, dark, winter, zoom) => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' }), faults = []; p.on('pageerror', (e) => faults.push(e.message));
  await p.goto(url); await p.waitForFunction(() => globalThis.ready); await p.evaluate(([z, w]) => { choose('empty', 1); if (w) document.querySelector('[data-season=winter]').click(); go(z); document.getElementById('panels')?.remove(); }, [zoom, winter]); await p.waitForTimeout(3500);
  if (faults.length) throw new Error(faults.join()); const picture = await p.locator('#map').screenshot(); await p.close(); return picture;
};
const count = await browser.newPage();
const results = await Promise.all([[false, false, 1.7], [true, false, 1.7], [false, true, 1.7], [false, false, 2.7]].map(async ([dark, winter, zoom]) => {
  const [a, b] = await Promise.all([take(pathToFileURL(file('../mockup/empty-land.html')).href, dark, winter, zoom), take(pathToFileURL(page).href, dark, winter, zoom)]);
  const r = await count.evaluate(async ([x, y]) => {
    const read = async (src) => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); w = i.width; return c.getImageData(0, 0, i.width, i.height).data; }; var w;
    const [m, n] = [await read(x), await read(y)]; let differ = 0, clear = 0, left = 0, most = 0; for (let i = 0; i < m.length; i += 4) { const d = Math.max(Math.abs(m[i] - n[i]), Math.abs(m[i + 1] - n[i + 1]), Math.abs(m[i + 2] - n[i + 2])); if (d) differ++; if (d > 8) { clear++; const x = (i / 4) % w, y = Math.floor(i / 4 / w); if (x > 400 && x < 620 && y > 150 && y < 300) left++; } most = Math.max(most, d); } return { pixels: m.length / 4, differ, clear, left, most };
  }, [a.toString('base64'), b.toString('base64')]);
  const name = `${dark ? 'dark' : 'light'} ${winter ? 'winter' : 'summer'} ${zoom}`; if (name === 'light summer 1.7') { writeFileSync(join(tmpdir(), 'alive-066-mockup.png'), a); writeFileSync(join(tmpdir(), 'alive-066-build.png'), b); }
  return [name, r];
}));
// `clear` differs by more than 8 of 255, and `left` is the part of that on the empty land (zoom 1.7). The rest are people, who walk at their own pace.
for (const [name, r] of results) console.log(name, JSON.stringify(r));
await browser.close();
