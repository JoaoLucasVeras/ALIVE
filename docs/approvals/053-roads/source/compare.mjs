// Compares the game's roads with the approved mockup, pixel by pixel: node docs/approvals/053-roads/source/compare.mjs [folder for the pictures]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const file = (path) => fileURLToPath(new URL(path, import.meta.url)), folder = process.argv[2];
// Trees give way to the mockup's roads, as on its own page.
const giveWay = { name: 'give-way', setup: (b) => b.onLoad({ filter: /render.decoration\.ts$/ }, ({ path }) => { const from = readFileSync(path, 'utf8'), contents = from.replace('kept.every((spot)', '[...kept, ...((globalThis as any).ROAD_ROOM ?? [])].every((spot)'); if (contents === from) throw new Error(path); return { contents, loader: 'ts' }; }) };
const { outputFiles } = await build({ entryPoints: [file('compare.ts')], bundle: true, format: 'iife', target: 'es2022', write: false, nodePaths: [file('../../../../game/node_modules')], plugins: [giveWay] });
const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
await Promise.all([false, true].map(async (dark) => {
  const p = await browser.newPage(); p.on('pageerror', (e) => console.error(e.message)); await p.setContent('<!doctype html><body>'); await p.addScriptTag({ content: outputFiles[0].text });
  for (const what of ['done', 'halfway']) for (const zoom of [0.42, 0.9, 1.45]) {
    const { roads, apart, most, mockup, game } = await p.evaluate((w) => globalThis.look(...w), [what, zoom, dark]), name = `${what} ${zoom}${dark ? ' dark' : ''}`;
    console.log(`${name}: ${roads} pixels of road in the mockup, ${apart} different in the game, by ${most} of 255 at most`);
    if (folder) for (const [who, url] of [['mockup', mockup], ['game', game]]) writeFileSync(`${folder}/${name.replaceAll(' ', '-')}-${who}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
}));
await browser.close();
