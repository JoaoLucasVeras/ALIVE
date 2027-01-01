// Makes the mockup's page: node docs/approvals/054-living-map/mockup/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), read = (path, base = here) => readFileSync(new URL(path, base), 'utf8');
// The ten people and the visitor who only act out a way of life step aside for people with real jobs. Nothing else in the game's drawing is changed.
const swap = (filter, from, to) => ({ name: from, setup: (b) => b.onLoad({ filter }, ({ path }) => { const old = readFileSync(path, 'utf8'), contents = old.replace(from, to); if (contents === old) throw new Error(path); return { contents, loader: 'ts' }; }) });
const plugins = [swap(/render.camp-view\.ts$/, 'const PEOPLE = 10;', 'const PEOPLE = 0;'), swap(/render.camp-life\.ts$/, '[3, 1, 0][newcomers]', '[0, 0, 0][newcomers]')];
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('main.ts', here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, plugins, nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))] });
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const page = read('page.html').replace('/*fonts*/', () => fonts).replace('<script>/*code*/', () => `<script type="module">${outputFiles[0].text.replaceAll('</script', '<\\/script')}`);
writeFileSync(new URL('living.html', here), page); console.log(`living.html ${Math.round(page.length / 1024)} KB`);
