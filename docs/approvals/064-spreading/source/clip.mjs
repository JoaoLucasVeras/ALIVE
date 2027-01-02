// Films the page with captions, as it really runs: node docs/approvals/064-spreading/source/clip.mjs
// The years of waiting run four times as fast in the clip.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
setTimeout(() => { console.error('took too long'); process.exit(1); }, 230_000).unref();
p.setDefaultTimeout(120_000);
const parts = [], now = () => (Date.now() - opened) / 1000;
const caption = (text) => p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text);
/** Films something, and keeps it at this many times its speed. */
const film = async (text, run, times = 1) => { await caption(text); const from = now(); await run(); parts.push([from, now(), times]); };
const wait = (seconds) => () => p.waitForTimeout(seconds * 1000), says = () => game.locator('#advisors').innerText();
const until = async (when) => { while (!when.test(await says())) await p.waitForTimeout(100); }, skip = (n) => async () => { await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction((to) => people > to, n); };
const begin = async (n) => { await p.evaluate((w) => begin(w), n); await game.locator('.top').waitFor(); await p.waitForTimeout(900); };
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form,#why{display:none!important}#cap{top:80px;bottom:auto!important;max-width:520px!important;font-size:18px!important}' });
await begin(12);
await film('World 12. Ten people begin on one region. We skip six years.', async () => { await p.waitForTimeout(3000); });
await film('World 12. Ten people begin on one region. We skip six years.', skip(100), 5);
await film('More than 100 people. One region has no room for more, so the village works on the next one.', wait(6));
await film('It takes 10 days, which is 20 seconds at normal speed.', () => until(/We have spread to/), 2);
await film('The village covers two regions now, and has room for 200 people.', wait(7));
await film('We skip more than a year.', skip(200), 4);
await film('More than 200 people. A village gets no larger than two regions, so it is crowded and grows half as fast.', wait(7));
await begin(13); await film('World 13, a land of forests and lakes.', wait(2)); await film('World 13, a land of forests and lakes.', skip(100), 5);
await p.evaluate(() => set(4)); await film('This village cannot take the lake.', () => until(/We have spread to/)); await p.evaluate(() => set(1));
await film('It takes the forest by the river. Half of that forest is gone.', wait(6));
const video = p.video(); await context.close(); await browser.close();
const cut = parts.map(([a, b, n], i) => `[0:v]trim=${a}:${b},setpts=(PTS-STARTPTS)/${n}[p${i}]`).join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', await video.path(), '-filter_complex', `${cut};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=1,fps=25[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${parts.reduce((sum, [a, b, n]) => sum + (b - a) / n, 0).toFixed(1)} seconds`);
