// Puts the page into one file: node docs/approvals/046-gathering-and-tools/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url);
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('main.ts', here))],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  charset: 'utf8',
});
const code = outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = readFileSync(new URL('page.html', here), 'utf8').replace('/*code*/', () => code);
writeFileSync(new URL('../play.html', here), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
