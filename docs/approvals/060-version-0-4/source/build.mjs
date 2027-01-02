// Puts version 0.4, with its thread and its fonts, into one page for teammates:
// node docs/approvals/060-version-0-4/source/build.mjs
// With a file name it makes the page for filming instead, where time can run faster: build.mjs /tmp/film.html
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), film = process.argv[2];
const read = (path, base = client) => readFileSync(new URL(path, base), 'utf8'), file = (path, base = client) => fileURLToPath(new URL(path, base));
const bundle = async (input, more = {}) => {
  const { outputFiles } = await build({ ...input, bundle: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8', jsx: 'automatic', jsxImportSource: 'preact', minifyWhitespace: true, ...more });
  return outputFiles[0].text;
};
const thread = await bundle({ entryPoints: [film ? file('thread.ts', here) : file('session/worker.ts')] });
// The world's thread comes from inside the page, as one page cannot bring a second file.
const start = `
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' })), RealWorker = globalThis.Worker;
globalThis.Worker = class extends RealWorker { constructor(_url, set) { super(code, { name: set?.name ?? '' }); ${film ? 'globalThis.WORLD = this;' : ''} } };
void import('./main.ts');`;
// Files go out through claude.ai, so that one file has a twin here.
const twin = { name: 'twin', setup(b) { b.onResolve({ filter: /\/download\.ts$/ }, () => ({ path: file('download.ts', here) })); } };
const code = await bundle({ stdin: { contents: start, resolveDir: file('.'), loader: 'ts' } }, { plugins: [twin], define: { THREAD: JSON.stringify(thread), 'location.search': '""', 'import.meta.url': '"https://alive.invalid/"' } });
const sheets = [...read('../index.html').matchAll(/href="\/src\/(.+?\.css)"/g)].map(([, name]) => name);
const fonts = read('fonts/fonts.css').replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const css = sheets.filter((name) => name !== 'fonts/fonts.css').map((name) => read(name)).join('') + read('copy.css', here);
const about = 'The ALIVE browser game, version 0.4: choose a world, name a people, choose how they live, and watch a Stone era camp gather, build, store food for winter and grow. Games are saved in the browser.';
const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>ALIVE 0.4</title><meta name="claude:search" content="${about}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${fonts}</style><style>${css}</style></head><body><div id="game" role="application" aria-label="Map. Drag or use the arrow keys to move, and the wheel or plus and minus to zoom. Tab goes to your settlements, and Shift and Tab to the panels."></div><div id="panels"></div><script>${code.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--')}</script></body></html>`;
writeFileSync(film ?? new URL('../../../versions/0.4/v04.html', here), page);
console.log(`${film ?? 'v04.html'} ${Math.round(page.length / 1024)} KB, ${sheets.length} style sheets`);
