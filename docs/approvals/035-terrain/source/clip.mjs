// Films the game with captions, as it really runs: node docs/approvals/035-terrain/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1120, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = false; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const key = (type, name) => p.frames().find((f) => f !== p.mainFrame()).evaluate(([t, k]) => dispatchEvent(new KeyboardEvent(t, { key: k })), [type, name]);
const zoom = async (name, times) => { for (let i = 0; i < times; i++) { await key('keydown', name); await p.waitForTimeout(260); } };
const pan = async (name, seconds) => { await key('keydown', name); await p.waitForTimeout(seconds * 1000); await key('keyup', name); };
const what = async (kind, number) => { await p.fill('#number', String(number)); await p.selectOption('#what', kind); await p.waitForTimeout(300); await game.locator('canvas').first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(900); };
await p.goto(new URL('../play.html', import.meta.url).href); await game.locator('.top').waitFor(); await p.waitForTimeout(900);
const from = (Date.now() - opened) / 1000;
await show('Your first camp, on the real land of world 7. The river and the mixed ground are new.', 5);
await what('medium', 7); await show('The same world without fog, to look at the land.', 3);
await show('Ground grows over the borders, as you chose.', 1.5); await pan('ArrowRight', 1.6); await p.waitForTimeout(1500);
await show('From far away each region has one ground, and coasts have a light band.', 0.5); await zoom('-', 4); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await p.waitForTimeout(3000);
await show('Rivers join on their way down to a lake or the sea.', 0.5); await zoom('+', 6); await p.waitForTimeout(2500);
await what('islands', 12); await show('A world of islands.', 0.5); await zoom('-', 5); await pan('ArrowUp', 1.5); await p.waitForTimeout(2000);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
