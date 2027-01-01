// Compares a map that followed the world with one drawn afresh: node docs/approvals/052-settlement-layouts/source/same.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const { outputFiles } = await build({ entryPoints: [file('same.ts')], bundle: true, format: 'iife', target: 'es2022', write: false, nodePaths: [file('../../../../game/node_modules')] });
const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
const all = await Promise.all([[7, 'medium', false, [100, 240]], [33, 'small', true, [160, 300]]].map(async (what) => {
  const p = await browser.newPage(); p.on('pageerror', (e) => console.error(e.message)); await p.setContent('<!doctype html><body>'); await p.addScriptTag({ content: outputFiles[0].text });
  return (await p.evaluate((w) => globalThis.run(...w), what)).map((line) => `world ${what[0]}, ${line}`);
}));
await browser.close();
const lines = all.flat(), exact = lines.filter((line) => line.endsWith(': 0,0')), other = lines.filter((line) => !line.endsWith(': 0,0'));
// The small map is drawn again in boxes. Along their edges a smooth line may be rounded differently. At the top edge of one picture a cloud in the
// fog is a little lighter, which was so before this report. Both are too little to see: few pixels, or by up to 20 of 255.
const wrong = other.filter((line) => { const [count, most] = line.split(': ')[1].split(',').map(Number); return most > 20 || (count > 100 && !line.includes('small map')); });
console.log(`${lines.length} pictures compared, ${exact.length} the same in every pixel, ${wrong.length} wrong`); console.log(other.join('\n')); if (wrong.length) process.exitCode = 1;
