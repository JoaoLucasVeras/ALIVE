// Films the game with captions, as it really runs: node docs/approvals/034-live-panels/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 860 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = false; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const world = async (number) => { await p.fill('#number', String(number)); await p.click('#open'); await p.waitForTimeout(200); await game.locator('.top').waitFor(); };
const press = (area, level) => game.locator(`[aria-label="${area} focus"] button`, { hasText: level }).click();
await p.goto(new URL('../play.html', import.meta.url).href); await game.locator('.top').waitFor(); await p.waitForTimeout(800);
const from = (Date.now() - opened) / 1000;
await show('A real world, made just now. Your ten people begin in it.', 5);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('The date comes from the world’s own clock.', 1); await game.locator('[aria-label="Double speed"]').click(); await p.waitForTimeout(4500);
await show('Priorities and way of life are now set in the world itself.', 1.5); await press('Trade', 'High'); await p.waitForTimeout(900); await press('Exploration', 'High'); await p.waitForTimeout(900); await game.locator('#life-food').selectOption('0'); await p.waitForTimeout(1800);
await show('A third High is refused, as before.', 1); await press('Culture', 'High'); await p.waitForTimeout(3000);
await world(12); await show('World 12: other land. Food, workers and orders are missing until the world has them.', 5);
await world(2026); await show('You see only what your people know. The rest is fog.', 1); await game.locator('.mini button', { hasText: 'Strategic' }).click(); await p.waitForTimeout(4500);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
