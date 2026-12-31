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
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{max-width:900px!important}' }); await game.locator('.top').waitFor(); await fast(4); await p.waitForTimeout(1500);
const from = (Date.now() - opened) / 1000;
await show('A people begins with three tents around a fire.', 5); await show('Every house it builds stands on the map as one hut. This people is made up, and time runs fast.', 14);
await show('Workshops look for their own ground, and fields lie on the plains next door.', 12); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await level('Regional'); await show('New places build their own layout. What stands there never moves.', 14); await fast(10); await show('Trees make room, and the name stays below the lowest building.', 9); await level('Strategic'); await show('From far away the marks remain, as before.', 5);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
