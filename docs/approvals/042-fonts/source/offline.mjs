// Plays the built game with no internet: cd game && npm run build, then node docs/approvals/042-fonts/source/offline.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';

const dist = new URL('../../../../game/apps/client/dist/', import.meta.url), KIND = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' };
const server = createServer((ask, answer) => { const path = new URL(ask.url, 'http://x').pathname.slice(1) || 'index.html'; try { const body = readFileSync(new URL(path, dist)); answer.writeHead(200, { 'content-type': KIND[path.split('.').at(-1)] ?? 'text/plain' }).end(body); } catch { answer.writeHead(404).end(); } }).listen(0);
await new Promise((ready) => server.on('listening', ready));
const home = `http://localhost:${server.address().port}/`, { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
/** A page that can reach nothing but the game itself. `late` holds back some font files for that many seconds. */
const open = async (path, late) => {
  const p = await browser.newPage({ viewport: { width: 1000, height: 700 } }); p.outside = []; p.fonts = []; p.faults = []; p.setDefaultTimeout(40_000); p.on('pageerror', (e) => p.faults.push(e.message));
  await p.route('**/*', async (route) => { const url = route.request().url(); if (!url.startsWith(home) && !/^(data|blob):/.test(url)) { p.outside.push(url); return route.abort(); } const font = /assets\/(.+)-[\w-]{8}\.woff2/.exec(url)?.[1]; if (font) { p.fonts.push(font); if (late?.test(font)) await new Promise((r) => setTimeout(r, 4000)); } return route.continue(); });
  await p.goto(home + path); return p;
};
const story = async (p, name) => { await p.getByText('Continue', { exact: true }).click(); await p.getByText('Start the story').click(); await p.getByText('Skip story').click(); await p.locator('#nameText').fill(name); await p.locator('.btn.main').click(); await p.locator('.top').waitFor(); await p.waitForTimeout(1500); };
const end = async (p) => { assert.deepEqual(p.outside, []); assert.deepEqual(p.faults, []); await p.close(); };
await Promise.all([
  (async () => { const p = await open('?world=482913'); await p.locator('.top').waitFor(); await p.waitForTimeout(1500); assert.ok(await p.evaluate(() => ['Inter', 'Space Grotesk'].every((f) => document.fonts.check(`600 13px "${f}"`))), 'not loaded'); console.log('an ordinary game reads', [...new Set(p.fonts)].join(', ')); assert.deepEqual([...new Set(p.fonts)].sort(), ['inter-latin', 'space-grotesk-latin']); await end(p); })(),
  (async () => { const p = await open(''); await story(p, 'Łódź'); console.log('a people named Łódź also reads', [...new Set(p.fonts)].join(', ')); assert.ok(p.fonts.includes('space-grotesk-latin-ext')); await end(p); })(),
  (async () => { const p = await open(''); await story(p, 'Жуя'); console.log('a people named Жуя, for which Space Grotesk has no letters, reads', [...new Set(p.fonts)].join(', ')); await end(p); })(),
  (async () => { const p = await open('gallery.html'); await p.waitForTimeout(1500); console.log('the gallery reads', [...new Set(p.fonts)].join(', ')); await end(p); })(),
  // The map draws its names as pictures. When letters arrive late, it must draw them again.
  (async () => {
    // Every name the map draws, and whether its letters were there.
    const drawn = async (late) => { const p = await open('about', late); await p.addInitScript(() => { globalThis.names = []; const real = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (text, ...at) { if (/Łódź/.test(text)) globalThis.names.push([document.fonts.check(this.font, text), Math.round(this.measureText(text).width * 100)]); return real.call(this, text, ...at); }; }); await p.goto(home); await story(p, 'Łódź'); await p.waitForTimeout(5000); const names = await p.evaluate(() => globalThis.names); await end(p); return names; };
    const late = await drawn(/latin-ext/), usual = await drawn(); console.log('Łódź on the map, [letters there, width], late:', JSON.stringify(late), 'usual:', JSON.stringify(usual)); assert.ok(late.at(-1)[0] && late.at(-1)[1] === usual.at(-1)[1]);
  })(),
]);
await browser.close(); server.close(); console.log('nothing was asked from outside the game');
