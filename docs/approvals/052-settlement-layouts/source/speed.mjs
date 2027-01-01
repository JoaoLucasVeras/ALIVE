// Times the map while a made-up people grows for ten years: node docs/approvals/052-settlement-layouts/source/speed.mjs [folder of another game to compare] [years]
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const file = (path) => fileURLToPath(new URL(path, import.meta.url)), game = process.argv[2] || file('../../../../game'), years = Number(process.argv[3] ?? 4);
const { outputFiles } = await build({ entryPoints: [file('speed.ts')], bundle: true, format: 'iife', target: 'es2022', write: false, nodePaths: [`${game}/node_modules`], alias: { CLIENT: `${game}/apps/client/src` } });
const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
for (const [size, zoom] of [['medium', 1.45], ['medium', 0.42], ['large', 0.9], ['large', 0.31]]) {
  const p = await browser.newPage(); p.on('pageerror', (e) => console.error(e.message)); await p.setContent('<!doctype html><body>'); await p.addScriptTag({ content: outputFiles[0].text });
  console.log(JSON.stringify(await p.evaluate(([s, z, y]) => globalThis.run(s, z, y), [size, zoom, years]))); await p.close();
}
await browser.close();
