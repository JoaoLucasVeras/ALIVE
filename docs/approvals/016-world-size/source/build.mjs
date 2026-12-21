// Puts the page into one file: node docs/approvals/016-world-size/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url);
const bundle = async (entry) => {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL(entry, here))],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    write: false,
    charset: 'utf8',
  });
  return outputFiles[0].text.replaceAll('</script', '<\\/script');
};
const worker = await bundle('worker.ts');
const code = await bundle('main.ts');
const page = readFileSync(new URL('page.html', here), 'utf8')
  .replace('/*worker*/', () => worker)
  .replace('/*code*/', () => code);
writeFileSync(new URL('../play.html', here), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
