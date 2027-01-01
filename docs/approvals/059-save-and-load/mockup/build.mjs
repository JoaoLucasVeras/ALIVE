// Makes the mockup's page: node docs/approvals/059-save-and-load/mockup/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), read = (path, base = here) => readFileSync(new URL(path, base), 'utf8');
const pictures = (folder) => readdirSync(folder).map((file) => [file.replace('.jpg', ''), `data:image/jpeg;base64,${readFileSync(new URL(file, folder)).toString('base64')}`]);
const maps = Object.fromEntries([...pictures(new URL('../../058-advisors/mockup/maps/', here)), ...pictures(new URL('maps/', here))]);
const code = (await build({ entryPoints: [fileURLToPath(new URL('main.tsx', here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))], define: { MAPS: JSON.stringify(maps) } })).outputFiles[0].text;
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const css = ['panels', 'guidance', 'settlement', 'new-game', 'advisors'].map((name) => read(`panels/${name}.css`, client)).join('') + read('saves.css');
writeFileSync(new URL('saves.html', here), read('page.html').replace('/*fonts*/', () => fonts).replace('/*css*/', () => css).replace('<script>/*code*/', () => `<script type="module">${code.replaceAll('</script', '<\\/script')}`));
