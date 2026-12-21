// Puts the mockup into one page: node docs/approvals/011-larger-world/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url);
const { outputFiles } = await build({
  entryPoints: [new URL('main.ts', here).pathname.replace(/^\/([A-Z]:)/i, '$1')],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  nodePaths: ['game/node_modules'],
});
const page = readFileSync(new URL('page.html', here), 'utf8').replace('/*code*/', () => outputFiles[0].text.replaceAll('</script', '<\\/script'));
writeFileSync(new URL('../world.html', here), page);
console.log(`world.html ${Math.round(page.length / 1024)} KB`);
