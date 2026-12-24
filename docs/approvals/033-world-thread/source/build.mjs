// Puts the page and its thread into one file: node docs/approvals/033-world-thread/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url);
const bundle = async (name, more = {}) => {
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL(name, here))], bundle: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8', logOverride: { 'empty-import-meta': 'silent' }, ...more });
  return outputFiles[0].text;
};
const thread = await bundle('thread.ts');
const code = (await bundle('main.ts', { define: { THREAD: JSON.stringify(thread) } })).replaceAll('</script', '<\\/script');
const page = readFileSync(new URL('page.html', here), 'utf8').replace('/*code*/', () => code);
writeFileSync(new URL('../play.html', here), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
