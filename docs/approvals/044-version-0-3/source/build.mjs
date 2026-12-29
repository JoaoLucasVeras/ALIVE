// Puts version 0.3, with its thread and its fonts, into one page for teammates. Version 0.3 is the code of
// commit b836e38 with the label "Version 0.3", so give the game folder of a copy of that commit:
// node docs/approvals/044-version-0-3/source/build.mjs <game folder>
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const game = pathToFileURL(`${resolve(process.argv[2] ?? 'game')}/`), client = new URL('apps/client/src/', game);
const { build } = await import(new URL('node_modules/esbuild/lib/main.js', game).href);
const read = (path) => readFileSync(new URL(path, client), 'utf8');
const bundle = async (input, more = {}) => {
  const { outputFiles } = await build({ ...input, bundle: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8', jsx: 'automatic', jsxImportSource: 'preact', minifyWhitespace: true, ...more });
  return outputFiles[0].text;
};
const thread = await bundle({ entryPoints: [fileURLToPath(new URL('session/worker.ts', client))] });
// The world's thread comes from inside the page, as one page cannot bring a second file.
const start = `
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' })), RealWorker = globalThis.Worker;
globalThis.Worker = class extends RealWorker { constructor(_url, set) { super(code, { name: set?.name ?? '' }); } };
void import('./main.ts');`;
const code = await bundle({ stdin: { contents: start, resolveDir: fileURLToPath(client), loader: 'ts' } }, { define: { THREAD: JSON.stringify(thread), 'location.search': '""', 'import.meta.url': '"https://alive.invalid/"' } });
const fonts = read('fonts/fonts.css').replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const css = ['style.css', 'panels/panels.css', 'panels/new-game.css', 'panels/story.css'].map(read).join('');
const about = 'The ALIVE browser game, version 0.3: choose a world, watch the opening story, name a people, choose how they live, and look around a Stone era camp on a newly made map.';
const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>ALIVE 0.3</title><meta name="claude:search" content="${about}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${fonts}</style><style>${css}</style></head><body><div id="game" role="application" aria-label="Map. Drag or use the arrow keys to move, and the wheel or plus and minus to zoom. Tab goes to your settlements, and Shift and Tab to the panels."></div><div id="panels"></div><script>${code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')}</script></body></html>`;
writeFileSync(new URL('../../../versions/0.3/v03.html', import.meta.url), page);
console.log(`v03.html ${Math.round(page.length / 1024)} KB`);
