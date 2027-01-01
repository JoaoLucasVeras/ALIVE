// Makes the mockup's page: node docs/approvals/053-roads/mockup/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), read = (path, base = here) => readFileSync(new URL(path, base), 'utf8');
// Trees and grass give way to the roads of this page. Nothing else in the game's drawing is changed.
const giveWay = { name: 'give-way', setup: (b) => b.onLoad({ filter: /render.decoration\.ts$/ }, ({ path }) => {
  const from = readFileSync(path, 'utf8'), contents = from.replace('kept.every((spot)', '[...kept, ...((globalThis as any).ROAD_ROOM ?? [])].every((spot)'); if (contents === from) throw new Error(path); return { contents, loader: 'ts' };
}) };
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('main.ts', here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, plugins: [giveWay], nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))] });
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const page = read('page.html').replace('/*fonts*/', () => fonts).replace('<script>/*code*/', () => `<script type="module">${outputFiles[0].text.replaceAll('</script', '<\\/script')}`);
writeFileSync(new URL('roads.html', here), page); console.log(`roads.html ${Math.round(page.length / 1024)} KB`);
