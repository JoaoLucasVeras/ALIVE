// Puts the whole game, with its thread, into one page: node docs/approvals/053-roads/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here);
const read = (path, base = here) => readFileSync(new URL(path, base), 'utf8');
// Every part of the map that is drawn again is told to the page, which lights it up. Nothing else in the game is changed.
const told = { name: 'told', setup: (b) => b.onLoad({ filter: /render.(terrain|standing|fog)\.ts$/ }, ({ path }) => {
  const from = readFileSync(path, 'utf8'), contents = from.replace(/if \(next\) (this\.#drawPiece|this\.#show|drawFog)\(/, 'if (next) (globalThis as any).DREW?.(next.piece), $1(');
  if (contents === from) throw new Error(path); return { contents, loader: 'ts' };
}) };
// Nobody can pave a road yet. The button of the page tells the drawing that every road there is now gets paved.
const paved = { name: 'paved', setup: (b) => b.onLoad({ filter: /render.known-map\.ts$/ }, ({ path }) => {
  let contents = readFileSync(path, 'utf8');
  for (const [from, to] of [[/sameData\(view\.roads, before\.roads\)/, 'sameData(view.roads, before.roads) && !(globalThis as any).PAVING'], [/to: idToCell\(size, to\),?\s*\}\)/, 'to: idToCell(size, to), ...(isPaved(id) && { paved: 1 }) })']]) { if (!from.test(contents)) throw new Error(`${path} has no ${from}`); contents = contents.replace(from, to); }
  return { contents: `${contents}
const PAVED = new Set<number>();
function isPaved(id: number): boolean { const g = globalThis as any; if (g.PAVING) { PAVED.add(id); queueMicrotask(() => { g.PAVING = false; }); } return PAVED.has(id); }`, loader: 'ts' };
}) };
const bundle = async (url, more = {}) => {
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(url)], bundle: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8', jsx: 'automatic', jsxImportSource: 'preact', minifyWhitespace: true, plugins: [told, paved], ...more });
  return outputFiles[0].text;
};
const thread = await bundle(new URL('thread.ts', here));
// The page asks for a world through ASKED, as the address of the page itself belongs to the report.
const game = await bundle(new URL('main.ts', here), { define: { THREAD: JSON.stringify(thread), 'location.search': 'ASKED', 'import.meta.url': '"https://alive.invalid/"' } });
// The font files go into the page as text.
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const css = read('style.css', client) + read('panels/panels.css', client) + read('panels/new-game.css', client) + read("panels/story.css", client);
const inside = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ALIVE</title><style id="letters">${fonts}</style><style>${css}</style></head><body><div id="game" role="application" aria-label="Map. Drag or use the arrow keys to move, and the wheel or plus and minus to zoom."></div><div id="panels"></div><script>var ASKED=/*asked*/""</script><script>${game.replaceAll('</script', '<\\/script')}</script></body></html>`;
const page = read('page.html').replace('/*inside*/', () => JSON.stringify(inside).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--'));
writeFileSync(new URL('../play.html', here), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
