// Draws the peoples and fog of mockup 0.2 twice, with the mockup's own code and with the game's, and
// counts the pixels that differ: node docs/approvals/037-borders-fog/source/compare.mjs [folder for the pictures]
// Left out on both sides: what Lucas changed since (trees, hills, the four new colours, the shapes on the
// border) and what comes with later steps (towns, roads, names, towers, contested land, other stages).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const { chromium } = createRequire(import.meta.url)('playwright'), file = (path) => fileURLToPath(new URL(path, import.meta.url)), folder = process.argv[2];
/** Changes a source file while it is bundled. Every change must find its text. */
const change = (filter, changes) => ({ name: 'change', setup: (b) => b.onLoad({ filter }, ({ path }) => { let contents = readFileSync(path, 'utf8'); for (const [from, to] of changes) { if (!contents.includes(from)) throw new Error(`${path} has no ${from}`); contents = contents.replace(from, to); } return { contents, loader: 'ts' }; }) });
const bundle = async (entry, plugins, format) => (await build({ entryPoints: [file(entry)], bundle: true, format, target: 'es2022', write: false, nodePaths: [file('../../../../game/node_modules')], plugins })).outputFiles[0].text.replaceAll('</script', '<\\/script');
// From the second stage on, every people has the plain border: the one of a chiefdom.
const peoples = change(/011-larger-world.source.peoples\.ts$/, [['CIVS.map((v) => v.stages[stage]!)', 'CIVS.map(() => (stage ? 2 : 0))'], ['contested.add(h.i);', '{}']]);
const old = await bundle('../../011-larger-world/source/main.ts', [peoples, change(/011-larger-world.source.draw\.ts$/, [['if (strategic) this.#far(this.c, cells, sharp);', ''], ['for (const country of scene.countries) this.#roads(country, z);', ''], ['for (const plan of this.#plansIn(view, f, scene)) this.#floor(plan, z);', 'return;'], ['    this.#far(c, CELLS, BAKE);\n', ''], ['if (homes > 0) {', 'if (false) {'], ['for (const m of country.marks) {', 'for (const m of [] as typeof country.marks) {'], ['    this.#labels(scene, f);', '']])], 'iife');
const now = await bundle('mockup-world.ts', [peoples, change(/client.src.theme\.ts$/, [["'#2043a3'", "'#3f74c4'"], ["'#90294b'", "'#b8477d'"], ["'#f3c530'", "'#9a7416'"], ["'#1e2228'", "'#5f6673'"], ["'#1b3d9c'", "'#5b8edb'"], ['light.rival4', "'#cf6595'"], ['light.rival5', "'#b8923a'"], ["'#e7ebf3'", "'#8f96a3'"]]), change(/render.territory\.ts$/, [['if (!mark) return;', 'return;']]), change(/render.rivers\.ts$/, [['const lines: RiverLine[] = [];', 'if (map) return globalThis.mockupRivers; const lines: RiverLine[] = [];']]), change(/render.decoration\.ts$/, [['const plains = new Set(', 'if (map) return { houses: [], walkers: [], near: () => [], far: () => [] }; const plains = new Set(']])], 'esm');
const browser = await chromium.launch(), size = { width: 1000, height: 700 };
const open = async (html, dark) => { const p = await browser.newPage({ viewport: size, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' }); p.on('pageerror', (e) => console.error(e.message)); await p.route(/^http/, (r) => r.abort()); await p.setContent(html); return p; };
const page = readFileSync(file('../../011-larger-world/source/page.html'), 'utf8').replace('/*code*/', () => old).replace('</style>', '.panel,#about,#strip,#place{visibility:hidden!important}</style>');
const bare = `<!doctype html><style>body{margin:0;overflow:hidden}</style><script type="module">${now}</script>`;
const compare = async (p, a, b) => p.evaluate(async ([one, two]) => {
  let high; // The small maps are 286 and 283 high, so the second is stretched to the first.
  const read = async (src) => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); high ??= Math.round(i.height * 1000 / i.width); const c = new OffscreenCanvas(1000, high).getContext('2d'); c.drawImage(i, 0, 0, c.canvas.width, c.canvas.height); return c.getImageData(0, 0, c.canvas.width, c.canvas.height).data; };
  const [x, y] = [await read(one), await read(two)]; let any = 0, clear = 0; const n = Math.min(x.length, y.length);
  for (let i = 0; i < n; i += 4) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); if (d > 4) any++; if (d > 24) clear++; }
  return [any, clear].map((k) => (k * 400) / n);
}, [a, b].map((png) => png.toString('base64')));
const save = (name, a, b) => { if (folder) { writeFileSync(`${folder}/${name}-mockup.png`, a); writeFileSync(`${folder}/${name}-game.png`, b); } };
await Promise.all([false, true].map(async (dark) => {
  const [m, g] = await Promise.all([open(page, dark), open(bare, dark)]); await m.waitForFunction(() => window.alive); await g.waitForFunction(() => globalThis.ready);
  for (const [name, stage, lifted, col, row, zoom] of [['camp', 0, false, 5, 6, 1.45], ['camp-far', 0, false, 5, 6, 0.42], ['countries', 2, false, 8, 6, 0.42], ['clouds', 2, false, 8, 6, 0.31], ['near', 2, false, 8, 6, 0.9], ['middle', 3, false, 14, 8, 0.7], ['no-fog', 3, true, 26, 12, 0.35]]) {
    await m.evaluate(([s, l, c, r, z]) => window.alive.show({ stage: s, lifted: l, cam: { x: window.alive.WIDE * (c + 0.5 * (r & 1)), y: 84 * r, z } }), [stage, lifted, col, row, zoom]);
    const small = Buffer.from((await g.evaluate((a) => window.look(...a), [stage, lifted, col, row, zoom])).split(',')[1], 'base64');
    const old = Buffer.from((await m.evaluate(() => document.getElementById('small').toDataURL())).split(',')[1], 'base64');
    const [a, b] = [await m.screenshot(), await g.screenshot()], [any, clear] = await compare(g, a, b), [anyS, clearS] = await compare(g, old, small);
    save(`${name}${dark ? '-dark' : ''}`, a, b); save(`${name}${dark ? '-dark' : ''}-small`, old, small);
    console.log(`${dark ? 'dark ' : 'light'} ${name.padEnd(9)} zoom ${zoom}: ${any.toFixed(2)}% differ at all, ${clear.toFixed(3)}% clearly. Small map: ${anyS.toFixed(2)}% and ${clearS.toFixed(3)}%`);
  }
}));
await browser.close();
