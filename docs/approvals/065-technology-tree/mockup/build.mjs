// Makes the mockup's page: node docs/approvals/065-technology-tree/mockup/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), read = (path, base = here) => readFileSync(new URL(path, base), 'utf8');
const folder = new URL('../../058-advisors/mockup/maps/', here), maps = Object.fromEntries(readdirSync(folder).map((file) => [file.replace('.jpg', ''), `data:image/jpeg;base64,${readFileSync(new URL(file, folder)).toString('base64')}`]));
// The top bar with the research box right after the people, as in this proposal. In the game it is the last box, and folds away first.
const change = (text, from, to) => { if (!text.includes(from)) throw new Error(`no longer there: ${from}`); return text.replace(from, () => to); }, asProposed = { name: 'as proposed', setup(b) {
  b.onLoad({ filter: /panels\/top-bar\.tsx$/ }, () => ({ loader: 'tsx', contents: change(change(read('panels/top-bar.tsx', client), '    ...(research ? [researchBox(research)] : []),\n', ''), '...(stores ?? []).map(storeBox)', '...(research ? [researchBox(research)] : []), ...(stores ?? []).map(storeBox)') }));
  b.onLoad({ filter: /panels\/store-box\.tsx$/ }, () => ({ loader: 'tsx', contents: change(read('panels/store-box.tsx', client), '<small>{percent}%</small>', '{percent >= 0 && <small>{percent}%</small>}') }));
} };
const code = (await build({ entryPoints: [fileURLToPath(new URL('main.tsx', here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, plugins: [asProposed], jsx: 'automatic', jsxImportSource: 'preact', nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))], define: { MAPS: JSON.stringify(maps) } })).outputFiles[0].text;
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const css = ['panels', 'guidance', 'settlement', 'new-game', 'advisors', 'saves'].map((name) => read(`panels/${name}.css`, client)).join('') + read('tree.css');
writeFileSync(new URL('tree.html', here), read('page.html').replace('/*fonts*/', () => fonts).replace('/*css*/', () => css).replace('<script>/*code*/', () => `<script type="module">${code.replaceAll('</script', '<\\/script')}`));
