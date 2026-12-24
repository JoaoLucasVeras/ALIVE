// Films the page with captions, as it really runs: node docs/approvals/033-world-thread/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 960 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage();
const ready = async () => { await p.waitForTimeout(80); await p.waitForFunction(() => !alive.busy(), null, { timeout: 90_000 }); };
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = false; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
await p.goto(new URL('../play.html', import.meta.url).href); await ready(); await p.evaluate(() => document.fonts.ready); await p.click('[data-speed="2"]');
const from = (Date.now() - opened) / 1000;
await show('The world runs beside the screen. Scouts walk, and the ball keeps rolling.', 5);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await p.selectOption('#size', 'huge'); await ready(); await show('Making a huge world, beside the screen: the ball never stops.', 4);
await p.click('#save'); await ready(); await show('Saving it: nothing to feel either.', 4);
await p.click('[data-way=inside]'); await ready(); await show('Before: the same world on the screen’s own line. It stood still while the world was made.', 5);
await p.click('#save'); await ready(); await show('And again while it was saved.', 4);
await p.click('[data-way=beside]'); await ready(); await show('Pause, normal and fast work as before.', 1.5); await p.click('[data-speed="0"]'); await p.waitForTimeout(1500); await p.click('[data-speed="2"]'); await p.waitForTimeout(1500);
await p.click('#same'); await ready(); await show('And it is exactly the same world as one played directly.', 4.5);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
