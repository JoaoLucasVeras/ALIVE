// Puts the page into one file, with the games of tools/results: node docs/approvals/070-balance-harness/source/build.mjs
// First, in game: npm run harness -- --name usual, and the same with --choose food=0 --name food0 and --choose food=2 --name food2
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url);
const bundle = async (name, more = {}) => (await build({ entryPoints: [fileURLToPath(new URL(name, here))], bundle: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8', minifyWhitespace: true, ...more })).outputFiles[0].text;
const games = ['food0', 'usual', 'food2'].map((name) => JSON.parse(readFileSync(new URL(`../../../../game/tools/results/${name}/games.json`, here), 'utf8')));
const code = (await bundle('main.ts', { define: { THREAD: JSON.stringify(await bundle('thread.ts')), GAMES: JSON.stringify(gzipSync(JSON.stringify(games)).toString('base64')) } })).replaceAll('</script', '<\\/script');
const page = readFileSync(new URL('page.html', here), 'utf8').replace('/*code*/', () => code);
writeFileSync(new URL('../play.html', here), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
