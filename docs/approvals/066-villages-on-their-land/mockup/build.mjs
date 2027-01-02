// Makes the mockup's page: node docs/approvals/066-villages-on-their-land/mockup/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), read = (path, base = here) => readFileSync(new URL(path, base), 'utf8'), looks = JSON.stringify(fileURLToPath(new URL('looks.ts', here))), state = JSON.stringify(fileURLToPath(new URL('state.ts', here)));
// The game's own drawing, with three small openings for what this page tries out.
const swap = (file, ...pairs) => ({ name: file, setup: (b) => b.onLoad({ filter: new RegExp(`render.${file.replace('/', '.')}\\.ts$`) }, ({ path }) => { let text = readFileSync(path, 'utf8'); for (const [from, to] of pairs) { if (!text.includes(from)) throw new Error(`${path}: ${from}`); text = text.replace(from, () => to); } return { contents: text, loader: 'ts' }; }) });
const plugins = [
  swap('sprites/catalogue', ['import { BUILDINGS }', `import { LEFT } from ${looks};\nimport { BUILDINGS }`], ['  ...IN_WARM_LAND,', '  ...IN_WARM_LAND,\n  ...LEFT,']),
  swap('sprites/seasonal', ['import { BUILDINGS }', `import { dried, LEFT } from ${looks};\nimport { BUILDINGS }`], ['  ...{ log: FROM_MOCKUP.log', '  ...{ hutLeft: LEFT.hutLeft, hutRuin: LEFT.hutRuin, weeds: LEFT.weeds, flowers: LEFT.flowers },\n  ...{ log: FROM_MOCKUP.log'], ['hut: 8.5,', 'hut: 8.5, hutLeft: 8.5, hutRuin: 5, weeds: 1, flowers: 1,'], ['    case \'grass\':\n      return grass', `    case 'hutLeft': case 'hutRuin': case 'weeds': case 'flowers':
      return CHANGING[name === 'flowers' && season >= 2 ? 'weeds' : name].draw(season >= 2 ? dried(pen) : pen);
    case 'grass':\n      return grass`]),
  swap('built', ["import type { Look }", `import { NOW } from ${state};\nimport type { Look }`], ['({ name }: Part): SpriteName => name;', "({ name }: Part): SpriteName => (name === 'hut' ? (NOW.look === 2 ? 'hutRuin' : 'hutLeft') : name) as SpriteName;"]),
];
const code = (await build({ entryPoints: [fileURLToPath(new URL('main.ts', here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, plugins, nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))] })).outputFiles[0].text;
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const page = read('page.html').replace('/*fonts*/', () => fonts).replace('/*css*/', () => read('panels/panels.css', client)).replace('<script>/*code*/', () => `<script type="module">${code.replaceAll('</script', '<\\/script')}`);
writeFileSync(new URL('empty-land.html', here), page); console.log(`empty-land.html ${Math.round(page.length / 1024)} KB`);
