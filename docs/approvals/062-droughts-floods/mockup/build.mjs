// Makes the mockup's page: node docs/approvals/062-droughts-floods/mockup/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), client = new URL('../../../../game/apps/client/src/', here), read = (path, base = here) => readFileSync(new URL(path, base), 'utf8'), looks = JSON.stringify(fileURLToPath(new URL('looks.ts', here))), state = JSON.stringify(fileURLToPath(new URL('state.ts', here)));
// The game's own drawing, with four small openings for what this page tries out.
const swap = (file, ...pairs) => ({ name: file, setup: (b) => b.onLoad({ filter: new RegExp(`render.${file.replace('/', '.')}\\.ts$`) }, ({ path }) => { let text = readFileSync(path, 'utf8'); for (const [from, to] of pairs) { if (!text.includes(from)) throw new Error(`${path}: ${from}`); text = text.replace(from, () => to); } return { contents: text, loader: 'ts' }; }) });
const plugins = [
  swap('sprites/catalogue', ['import { BUILDINGS }', `import { HARD } from ${looks};\nimport { BUILDINGS }`], ['  ...IN_WARM_LAND,', '  ...IN_WARM_LAND,\n  ...HARD,']),
  swap('dress', ['import type { Point }', `import { hardName } from ${state};\nimport type { Point }`], ['name: inClimate(placed.name, climate)', 'name: hardName(inClimate(placed.name, climate), placed.x, placed.y)']),
  swap('standing', ['return a === b || (looksSame(a, b)', 'return a === b || (a.hard === b?.hard && looksSame(a, b)']),
  swap('place-ground', ['import type { Point }', `import { isWet } from ${state};\nimport type { Point }`], ['    return this.#toRiver(', '    if (isWet(x + this.middle.x, y + this.middle.y)) return 0;\n    return this.#toRiver(']),
];
const code = (await build({ entryPoints: [fileURLToPath(new URL('main.ts', here))], bundle: true, format: 'esm', target: 'es2022', write: false, charset: 'utf8', minify: true, plugins, nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))] })).outputFiles[0].text;
const fonts = read('fonts/fonts.css', client).replace(/url\('\.\/(.+?)'\)/g, (_, name) => `url(data:font/woff2;base64,${readFileSync(new URL(`fonts/${name}`, client)).toString('base64')})`);
const page = read('page.html').replace('/*fonts*/', () => fonts).replace('/*css*/', () => read('panels/panels.css', client) + read('panels/advisors.css', client)).replace('<script>/*code*/', () => `<script type="module">${code.replaceAll('</script', '<\\/script')}`);
writeFileSync(new URL('hard-years.html', here), page); console.log(`hard-years.html ${Math.round(page.length / 1024)} KB`);
