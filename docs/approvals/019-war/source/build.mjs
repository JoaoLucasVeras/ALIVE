// Puts the page into one file: node docs/approvals/019-war/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url);
const file = (name) => fileURLToPath(new URL(name, here));
/** The drawing of mockup 0.2 is used as it is. Only the world it draws is another one. */
const examples = {
  name: 'examples',
  setup({ onResolve, onLoad }) {
    const from = (importer, name) => importer.replaceAll('\\', '/').endsWith(`011-larger-world/source/${name}`);
    onResolve({ filter: /^\.\/scene\.ts$/ }, ({ importer }) => (from(importer, 'draw.ts') ? { path: file('worlds.ts') } : undefined));
    // War is drawn over the land and its places, and under the names.
    onLoad({ filter: /011-larger-world[\\/]source[\\/]draw\.ts$/ }, ({ path }) => {
      const mark = '    c.setTransform(s, 0, 0, s, 0, 0);\n    this.#labels(scene, f);', code = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
      if (code.split(mark).length !== 2) throw new Error('The place for the war drawings has moved');
      return { loader: 'ts', contents: code.replace(mark, `    f.over?.(c, px);\n${mark}`) };
    });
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
