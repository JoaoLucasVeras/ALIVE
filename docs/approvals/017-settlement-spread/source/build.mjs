// Puts the page into one file: node docs/approvals/017-settlement-spread/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url);
const file = (name) => fileURLToPath(new URL(name, here));
/** The drawing of mockup 0.2 is used as it is. Only the world it draws is another one. */
const examples = {
  name: 'examples',
  setup({ onResolve }) {
    const from = (importer, name) => importer.replaceAll('\\', '/').endsWith(`011-larger-world/source/${name}`);
    onResolve({ filter: /^\.\/scene\.ts$/ }, ({ importer }) => (from(importer, 'draw.ts') ? { path: file('worlds.ts') } : undefined));
    onResolve({ filter: /^\.\/peoples\.ts$/ }, ({ importer }) => (from(importer, 'scene.ts') ? { path: file('peoples-here.ts') } : undefined));
  },
};
const { outputFiles } = await build({
  entryPoints: [file('main.ts')],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  write: false,
  charset: 'utf8',
  plugins: [examples],
  nodePaths: [fileURLToPath(new URL('../../../../game/node_modules', here))],
});
const code = outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = readFileSync(new URL('page.html', here), 'utf8').replace('/*code*/', () => code);
writeFileSync(new URL('../play.html', here), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
