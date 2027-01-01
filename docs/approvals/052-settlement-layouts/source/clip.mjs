// Films the page with captions, as it really runs: node docs/approvals/052-settlement-layouts/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const level = (name) => game.getByRole('button', { name, exact: true }).click(), fast = (n) => p.evaluate((n) => set(n), n), year = async (n) => { while (Number((await game.locator('.top').innerText()).match(/Year (\d+)/)?.[1] ?? 1) < n) await p.waitForTimeout(100); };
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{max-width:900px!important}' }); await game.locator('.top').waitFor(); await fast(1); await p.waitForTimeout(1500);
const from = (Date.now() - opened) / 1000;
await show('A people begins with three tents around a fire.', 3); await show('When a building is begun, two people walk over and it rises in steps.', 15);
await show('Each step follows the real work. Some of it is so fast that the drawing takes its time.', 15); await show('Workshops and fields go up in their own way.', 24); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await level('Regional'); await show('New places build too. What stands there never moves.', 10); await fast(10); await show('Ten times as fast: places fill up, and trees make room.', 9); await level('Strategic'); await show('From far away the marks remain, as before.', 4);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
