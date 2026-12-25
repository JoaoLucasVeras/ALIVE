// Compares the dashed line around what is picked with mockup 0.1's own drawing, and times the new
// work for each picture: node docs/approvals/038-clicking/source/compare.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const src = fileURLToPath(new URL('../../../../game/apps/client/src', import.meta.url));
const mockup = readFileSync(new URL('../../../mockups/ALIVE-mockup-0.1.html', import.meta.url), 'utf8');
const own = mockup.split('\n'), find = (start) => own.find((line) => line.startsWith(start)) ?? assert.fail(start);
const hexPath = find('function hexPath'), corner = /const corner = [^\n]*|function corner[^\n]*/.exec(mockup)[0];
const code = `
import { Application } from 'pixi.js'; import { Outline } from '${src}/render/outline.ts'; import { centre } from '${src}/render/map-units.ts'; import { THEMES } from '${src}/theme.ts'; import { Camera } from '${src}/render/camera.ts'; import { regionAt } from '${src}/render/pointing.ts';
const S3 = Math.sqrt(3), R = 56; ${corner}\n${hexPath}
const size = { cols: 90, rows: 60 }, id = 5 * 90 + 6, at = centre({ col: 6, row: 5 }), out = { looks: [] };
const app = new Application(); await app.init({ preference: 'webgl', width: 420, height: 420, antialias: true, background: '#7a7a7a', preserveDrawingBuffer: true }); app.ticker.stop();
for (const name of ['light', 'dark']) for (const z of [0.9, 1.8]) {
  const outline = new Outline(size, THEMES[name]); app.stage.addChild(outline.root); outline.root.scale.set(z); outline.root.position.set(210 - at.x * z, 210 - at.y * z); outline.follow(z); outline.show([id], undefined); app.render();
  const mine = new OffscreenCanvas(420, 420).getContext('2d'); mine.drawImage(app.canvas, 0, 0);
  const c = new OffscreenCanvas(420, 420).getContext('2d'); c.fillStyle = '#7a7a7a'; c.fillRect(0, 0, 420, 420); c.setTransform(z, 0, 0, z, 210 - at.x * z, 210 - at.y * z);
  hexPath(c, at.x, at.y, R - 5); c.strokeStyle = THEMES[name].label; c.lineWidth = 2 / z; c.setLineDash([6 / z, 4 / z]); c.stroke();
  const a = mine.getImageData(0, 0, 420, 420).data, b = c.getImageData(0, 0, 420, 420).data; let ink = [0, 0], apart = 0;
  for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]); if (d > 60) apart++; if (Math.abs(a[i] - 0x7a) > 60) ink[0]++; if (Math.abs(b[i] - 0x7a) > 60) ink[1]++; }
  out.looks.push({ name, z, mine: ink[0], mockup: ink[1], apart }); app.stage.removeChildren();
}
const camera = new Camera({ left: 0, top: 0, right: 9000, bottom: 5000 }); camera.resize(1920, 1080); camera.lookAt(3000, 2000); let t = performance.now(); for (let i = 0; i < 100000; i++) regionAt(camera, size, i % 1900, i % 1000); out.pointMs = (performance.now() - t) / 100000;
const many = new Outline(size, THEMES.light); many.show([0, 1, 2, 90, 91, 92, 93].map((n) => n + 1000), 1300); t = performance.now(); for (let i = 0; i < 500; i++) many.follow(1 + i / 1000); out.zoomMs = (performance.now() - t) / 500;
document.title = JSON.stringify(out);`;
const { outputFiles } = await build({ stdin: { contents: code, loader: 'ts', resolveDir: fileURLToPath(new URL('../../../../game', import.meta.url)) }, bundle: true, format: 'esm', target: 'es2022', write: false });
const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), p = await browser.newPage(); p.on('pageerror', (e) => console.error(e.message));
await p.setContent(`<script type="module">${outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`); await p.waitForFunction(() => document.title, undefined, { timeout: 60_000 });
console.log(JSON.parse(await p.title())); await browser.close();
