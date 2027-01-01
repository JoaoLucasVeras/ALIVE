// Puts the whole game, with its thread, into one page: node docs/approvals/058-advisors/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here);
const read = (path, base = here) => readFileSync(new URL(path, base), 'utf8');
const bundle = async (url, more = {}) => {
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(url)], bundle: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8', jsx: 'automatic', jsxImportSource: 'preact', minifyWhitespace: true, ...more });
  return outputFiles[0].text;
};
const thread = await bundle(new URL('thread.ts', here));
// The page asks for a world through ASKED, as the address of the page itself belongs to the report.
const game = await bundle(new URL('main.ts', here), { define: { THREAD: JSON.stringify(thread), 'location.search': 'ASKED', 'import.meta.url': '"https://alive.invalid/"' } });
// The font files go into the page as text.
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const css = read('style.css', client) + read('panels/panels.css', client) + read('panels/settlement.css', client) + read('panels/guidance.css', client) + read("panels/advisors.css", client) + read("panels/new-game.css", client) + read("panels/story.css", client);
const inside = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ALIVE</title><style id="letters">${fonts}</style><style>${css}</style></head><body><div id="game" role="application" aria-label="Map. Drag or use the arrow keys to move, and the wheel or plus and minus to zoom."></div><div id="panels"></div><script>var ASKED=/*asked*/""</script><script>${game.replaceAll('</script', '<\\/script')}</script></body></html>`;
const page = read('page.html').replace('/*inside*/', () => JSON.stringify(inside).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--'));
writeFileSync(new URL('../play.html', here), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
