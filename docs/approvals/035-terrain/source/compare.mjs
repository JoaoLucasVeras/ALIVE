// Draws the land of mockup 0.2 twice, with the mockup's own code and with the game's, and counts the
// pixels that differ: node docs/approvals/035-terrain/source/compare.mjs [folder for the pictures]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const { chromium } = createRequire(import.meta.url)('playwright'), file = (path) => fileURLToPath(new URL(path, import.meta.url)), folder = process.argv[2];
/** Changes a source file while it is bundled. Every change must find its text. */
const change = (filter, changes) => ({ name: 'change', setup: (b) => b.onLoad({ filter }, ({ path }) => { let contents = readFileSync(path, 'utf8'); for (const [from, to] of changes) { if (!contents.includes(from)) throw new Error(`${path} has no ${from}`); contents = contents.replace(from, to); } return { contents, loader: 'ts' }; }) });
const bundle = async (entry, plugins, format) => (await build({ entryPoints: [file(entry)], bundle: true, format, target: 'es2022', write: false, nodePaths: [file('../../../../game/node_modules')], plugins })).outputFiles[0].text.replaceAll('</script', '<\\/script');
// Only the land is compared: no trees, towns, roads, borders or names.
const old = await bundle('../../011-larger-world/source/main.ts', [change(/011-larger-world.source.draw\.ts$/, [['if (strategic) this.#far(this.c, cells, sharp);', ''], ['for (const country of scene.countries) this.#roads(country, z);', ''], ['for (const plan of this.#plansIn(view, f, scene)) this.#floor(plan, z);', 'return;'], ['this.#tints(scene, older, z, grow);', 'return;'], ['    this.#far(c, CELLS, BAKE);\n', '']])], 'iife');
const now = await bundle('mockup-land.ts', [change(/render.rivers\.ts$/, [['const lines: RiverLine[] = [];', 'if (map) return globalThis.mockupRivers; const lines: RiverLine[] = [];']]), change(/render.decoration\.ts$/, [['const plains = new Set(', 'if (map) return { placed: [], houses: [], walkers: [] }; const plains = new Set(']])], 'esm');
const browser = await chromium.launch(), size = { width: 1000, height: 700 };
const open = async (html, dark) => { const p = await browser.newPage({ viewport: size, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' }); p.on('pageerror', (e) => console.error(e.message)); await p.route(/^http/, (r) => r.abort()); await p.setContent(html); return p; };
const page = readFileSync(file('../../011-larger-world/source/page.html'), 'utf8').replace('/*code*/', () => old).replace('</style>', '.panel,#about,#strip,#place{display:none!important}</style>');
const bare = `<!doctype html><style>body{margin:0;overflow:hidden}</style><script type="module">${now}</script>`;
const compare = async (p, a, b) => p.evaluate(async ([one, two]) => {
  const read = async (src) => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; };
  const [x, y] = [await read(one), await read(two)]; let any = 0, clear = 0;
  for (let i = 0; i < x.length; i += 4) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); if (d > 2) any++; if (d > 24) clear++; }
  return [any, clear].map((n) => (n * 400) / x.length);
}, [a.toString('base64'), b.toString('base64')]);
await Promise.all([false, true].map(async (dark) => {
  const [m, g] = await Promise.all([open(page, dark), open(bare, dark)]); await m.waitForFunction(() => window.alive); await g.waitForFunction(() => globalThis.ready);
  for (const [name, col, row, zoom] of [['valley', 5, 6, 0.42], ['coast', 0, 12, 0.5], ['north', 20, -12, 0.42], ['fading', 5, 6, 0.67], ['rivers', 8, 3, 0.9], ['near', 20, 5, 1.3]]) {
    await m.evaluate(([c, r, z]) => window.alive.show({ stage: 0, lifted: true, cam: { x: window.alive.WIDE * (c + 0.5 * (r & 1)), y: 84 * r, z } }), [col, row, zoom]);
    await g.evaluate(([c, r, z]) => window.look(c, r, z), [col, row, zoom]);
    const [a, b] = [await m.screenshot(), await g.screenshot()], [any, clear] = await compare(g, a, b);
    if (folder) { writeFileSync(`${folder}/${name}${dark ? '-dark' : ''}-mockup.png`, a); writeFileSync(`${folder}/${name}${dark ? '-dark' : ''}-game.png`, b); }
    console.log(`${dark ? 'dark ' : 'light'} ${name.padEnd(7)} zoom ${zoom}: ${any.toFixed(2)}% differ at all, ${clear.toFixed(3)}% clearly`);
  }
}));
await browser.close();
