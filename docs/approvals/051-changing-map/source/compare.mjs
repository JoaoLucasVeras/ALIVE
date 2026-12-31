// Compares names, marks and small camps with mockup 0.2: node docs/approvals/051-changing-map/source/compare.mjs [folder for the pictures]
// Changed in the mockup, so that both show the same thing: it draws on whole pixels like the game; the names of peoples, of places in
// the valley and the smoke are left out; so are people who walk about (item 52), and the names of villages stand under the middle of the
// place, as they do until places have their real layout (item 50). The first homes of later stages are left out: the game has only bands.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const file = (path) => fileURLToPath(new URL(path, import.meta.url)), folder = process.argv[2];
const change = (filter, changes) => ({ name: 'change', setup: (b) => b.onLoad({ filter }, ({ path }) => { let contents = readFileSync(path, 'utf8'); for (const [from, to] of changes) { if (!contents.includes(from)) throw new Error(`${path} has no ${from}`); contents = contents.replaceAll(from, to); } return { contents, loader: 'ts' }; }) });
const plugins = [
  change(/011-larger-world.source.draw\.ts$/, [['#labels(', 'labels('], ['#town(', 'town('], ['const { c } = this;\n    c.font = font;', 'const { c } = this; x = Math.round(x); y = Math.round(y);\n    c.font = font;'], ['put(c, name, x, y - (z > 0.33 ? 26 : 0) * z, size, this.#sharp);', 'put(c, name, Math.round(x), Math.round(y - (z > 0.33 ? 26 : 0) * z), size, this.#sharp);'],
    ['const order = [...scene.world.towns]', 'const order = scene.world.towns.filter((t) => f.stage === 0 || !t.capital)'], ['for (const { titles, civ, stage } of scene.countries) {', 'for (const { titles, civ, stage } of [] as typeof scene.countries) {'], ['town.tier ? (plan.box[0] + plan.box[2]) / 2 : cell.x', 'cell.x'], ['(town.tier ? plan.box[3] - 24 : cell.y + 44)', 'cell.y + 44'],
    ['const folk = px > 1.1 ?', 'const folk = px > 99 ?'],     ['for (let i = 0; i < 16; i++) {', 'for (let i = 0; i < 0; i++) {'], ["write(name, '', col, row, 4);", '{ void [name, col, row]; }']]),
  change(/client.src.theme\.ts$/, [["'#2043a3'", "'#3f74c4'"], ["'#90294b'", "'#b8477d'"], ["'#f3c530'", "'#9a7416'"], ["'#1e2228'", "'#5f6673'"], ["'#1b3d9c'", "'#5b8edb'"], ['light.rival4', "'#cf6595'"], ['light.rival5', "'#b8923a'"], ["'#e7ebf3'", "'#8f96a3'"]]),
];
const { outputFiles } = await build({ entryPoints: [file('compare.ts')], bundle: true, format: 'esm', target: 'es2022', write: false, nodePaths: [file('../../../../game/node_modules')], plugins });
const fonts = readFileSync(file('../../../../game/apps/client/src/fonts/fonts.css'), 'utf8').replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(file(`../../../../game/apps/client/src/fonts/${name}`)).toString('base64')})`);
const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), p = await browser.newPage(); p.on('pageerror', (e) => console.error(e.message));
await p.setContent(`<!doctype html><style>${fonts}</style><script type="module">${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`); await p.waitForFunction(() => globalThis.look);
await p.evaluate(() => Promise.all(['600 13px "Space Grotesk"', '600 17px "Space Grotesk"', '500 12px Inter'].map((f) => document.fonts.load(f))));
const kept = {};
for (const [name, ...what] of [['first-near', 'names', 0, 5, 6, 1.45], ['first-far', 'names', 0, 8, 6, 0.42], ['marks-0.55', 'names', 2, 8, 6, 0.55], ['marks-0.42', 'names', 3, 14, 8, 0.42], ['marks-0.31', 'names', 4, 14, 8, 0.31], ['names-0.7', 'names', 2, 8, 6, 0.7], ['names-0.9', 'names', 3, 8, 6, 0.9], ['camp', 'camps', 0, 12, 6, 1.45], ['camp-far', 'camps', 0, 12, 6, 0.42]]) for (const dark of [false, true]) {
  const { ink, inkMine, apart, mine, old } = await p.evaluate((w) => globalThis.look(...w), [...what, dark]); if (!dark) kept[name] = { mockup: old, game: mine };
  console.log(`${name}${dark ? ' dark' : ''}: drawn pixels ${ink} in the mockup, ${inkMine} in the game, ${apart} clearly different (${((apart / ink) * 100).toFixed(1)}%)`);
  if (folder) for (const [who, url] of [['game', mine], ['mockup', old]]) writeFileSync(`${folder}/${name}${dark ? '-dark' : ''}-${who}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
// For the report: the same five places out of both, four times as large.
for (const who of ['mockup', 'game']) {
  const url = await p.evaluate(async ([kept, who]) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 800 }).getContext('2d'); c.fillStyle = '#d0dfa5'; c.fillRect(0, 0, 1200, 800); c.imageSmoothingEnabled = false;
    for (const [name, x, y, w, h, toX, toY] of [['first-far', 341, 317, 70, 50, 0, 0], ['marks-0.31', 299, 197, 70, 36, 300, 0], ['marks-0.42', 36, 137, 70, 50, 600, 0], ['marks-0.55', 491, 171, 70, 50, 880, 0], ['names-0.9', 459, 160, 170, 45, 260, 210], ['camp', 400, 290, 200, 100, 200, 400]]) { const i = new Image(); i.src = kept[name][who]; await i.decode(); c.drawImage(i, x, y, w, h, toX, toY, w * 4, h * 4); }
    return c.canvas.toDataURL('image/jpeg', 0.9);
  }, [kept, who]); writeFileSync(file(`../same-${who}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
