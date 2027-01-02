// Films the page with captions, as it really runs: node docs/approvals/066-villages-on-their-land/source/clip.mjs
// The years of waiting run up to six times as fast in the clip, and the two long changes twice, as this browser draws slowly.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
setTimeout(() => { console.error('took too long'); process.exit(1); }, 280_000).unref();
p.setDefaultTimeout(120_000);
const parts = [], now = () => (Date.now() - opened) / 1000;
const caption = (text) => p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text);
/** Films something, and keeps it at this many times its speed. */
const film = async (text, run, times = 1) => { await caption(text); const from = now(); await run(); parts.push([from, now(), times]); };
const wait = (seconds) => () => p.waitForTimeout(seconds * 1000), says = () => game.locator('#advisors').innerText();
const until = async (when) => { while (!when.test(await says())) await p.waitForTimeout(100); }, skip = (n) => async () => { await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction((to) => people > to, n); };
const begin = async (n) => { await p.evaluate((w) => begin(w), n); await game.locator('.top').waitFor(); await p.waitForTimeout(900); };
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form,#why{display:none!important}#cap{bottom:20px!important;max-width:520px!important;font-size:18px!important}' });
const press = (id) => p.evaluate((i) => document.getElementById(i).click(), id), pace = (n) => p.evaluate((f) => set(f), n), look = (zoom) => p.frames().find((f) => f !== p.mainFrame()).evaluate((z) => { CAMERA.stopZoom(); CAMERA.zoomTo(z); }, zoom);
await begin(12); await look(1.5);
await film('World 12. A camp grows into a village.', skip(100), 6);
await film('With more than 100 people it takes the next region.', () => until(/We have spread to/), 2);
await pace(4); await film('The next houses go up there.', wait(7)); await pace(1); await film('A street joins the two regions.', wait(4));
await film('We skip more than a year.', skip(185), 4);
await pace(1); await film('About 190 people. The village fills both regions.', wait(5));
await look(1.9); await press('famine'); await pace(4); await film('A famine, made up for this page. People die until one region has room for all.', () => p.waitForFunction(() => people <= 90));
await pace(1); await film('One house after another is left behind. Weeds and flowers grow between them.', wait(26), 2);
await pace(20); await film('The village grows again.', () => p.waitForFunction(() => people > 102), 2);
await pace(1); await film('People move back in, and the land is trodden again.', wait(18), 2);
await begin(2); await look(1.5); await film('World 2, a land of rivers.', skip(100), 6); await film('World 2, a land of rivers.', skip(185), 4);
await pace(1); await film('A bridge joins the two regions.', wait(7));
const video = p.video(); await context.close(); await browser.close();
const cut = parts.map(([a, b, n], i) => `[0:v]trim=${a}:${b},setpts=(PTS-STARTPTS)/${n}[p${i}]`).join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', await video.path(), '-filter_complex', `${cut};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=1,fps=25[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${parts.reduce((sum, [a, b, n]) => sum + (b - a) / n, 0).toFixed(1)} seconds`);
