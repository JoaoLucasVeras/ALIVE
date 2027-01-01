// Films the page with captions, as it really runs: node docs/approvals/056-first-ai/source/clip.mjs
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
const at = async (when) => { while (!when.test(await game.locator('.top').innerText())) await p.waitForTimeout(100); }, pace = (n) => p.evaluate((to) => set(to), n);
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{left:37%!important;max-width:520px!important}' });
await game.locator('.top').waitFor(); await p.waitForTimeout(2500); const from = (Date.now() - opened) / 1000;
await show('Ten people, and nobody tells them what to do. Once a day they choose.', 6); await show('Four gather berries. Two cut wood for the first house.', 6);
await pace(4); await show('On the right: the reason for each choice. Four times faster now.', 9); await at(/Year 1 · Summer/); await show('With a house there is room for children. Then come tools.', 9);
await pace(10); await show('Ten times faster, until winter.', 1); await at(/Year 1 · Winter/); await pace(1); await show('Nothing grows in winter, so they hunt with their new tools.', 7);
await pace(40); await show('Forty times faster: five more years.', 1); await at(/Year 6 · Summer/); await pace(1); await p.waitForTimeout(2500); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await show('More than 50 people, 11 houses, a storehouse and a knapper’s hut.', 8);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
