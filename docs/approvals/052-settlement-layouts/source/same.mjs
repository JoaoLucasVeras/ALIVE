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
// The small map is drawn again in boxes. Along their edges a smooth line may be rounded differently, by up to 6 of 255, which nobody can see.
const wrong = other.filter((line) => !line.includes('small map') || Number(line.split(',').at(-1)) > 8);
console.log(`${lines.length} pictures compared, ${exact.length} the same in every pixel, ${wrong.length} wrong`); console.log(other.join('\n')); if (wrong.length) process.exitCode = 1;
