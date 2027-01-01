// Makes the mockup's page: node docs/approvals/055-settlement-panel/mockup/build.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), read = (path, base = here) => readFileSync(new URL(path, base), 'utf8');
const bundle = async (name, more) => (await build({ entryPoints: [fileURLToPath(new URL(name, here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, ...more })).outputFiles[0].text;
const { shots } = await import(`data:text/javascript;base64,${Buffer.from(await bundle('days.ts', { platform: 'node' })).toString('base64')}`);
const maps = Object.fromEntries(readdirSync(new URL('maps/', here)).map((file) => [file.replace('.jpg', ''), `data:image/jpeg;base64,${readFileSync(new URL(`maps/${file}`, here)).toString('base64')}`]));
const code = await bundle('main.ts', { define: { SHOTS: JSON.stringify(shots), MAPS: JSON.stringify(maps) } });
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const page = read('page.html').replace('/*fonts*/', () => fonts).replace('/*css*/', () => read('panels/panels.css', client)).replace('<script>/*code*/', () => `<script type="module">${code.replaceAll('</script', '<\\/script')}`);
writeFileSync(new URL('panel.html', here), page); console.log(`panel.html ${Math.round(page.length / 1024)} KB`);
