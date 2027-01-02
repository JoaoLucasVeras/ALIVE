// Films the page with captions, as it really runs: node docs/approvals/068-scouts/source/clip.mjs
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
const begin = async (n) => { await p.evaluate((w) => begin(w), n); await game.locator('.top').waitFor(); await p.waitForTimeout(900); };
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form,#why{display:none!important}#cap{top:80px;bottom:auto!important;max-width:520px!important;font-size:18px!important}' });
const pace = (n) => p.evaluate((x) => set(x), n), chase = (on) => p.evaluate((x) => chase(x), on), told = () => p.locator('#why').textContent();
const till = async (day) => { while (Number((await told()).match(/Day (\d+)/)[1]) < day) await p.waitForTimeout(40); }, shown = async (when) => { while (!when.test(await told())) await p.waitForTimeout(60); };
const out = async (n) => { for (let i = 0; i < n; i++) { await game.locator('#game').press('-'); await p.waitForTimeout(150); } };
const priority = (n) => game.getByRole('group', { name: 'Exploration focus' }).locator('button').nth(n).evaluate((b) => b.click());
await begin('12');
await film('Ten people, and only the land around them is known.', wait(3.5)); await pace(10); await film('On day 20 the first scout leaves.', () => shown(/Out now/)); await pace(1); await chase(true);
await film('We follow them. They walk one region in two days.', () => till(25)); await pace(2);
await film('They see two regions far, so the fog lifts as they go.', () => till(37)); await chase(false);
await p.evaluate(() => set(1)); await out(5); await pace(4);
await film('They always turn back in time. Land they leave behind stays on the map.', () => shown(/Away for/));
await film('Home again after 30 days. Soon the Pathfinder tells what they found.', async () => { while (!/scout is back/.test(await says())) await p.waitForTimeout(60); }); await pace(1); await film('Home again after 30 days. Soon the Pathfinder tells what they found.', wait(6));
await priority(2); await pace(20); await film('Exploration on High: somebody is nearly always out. 100 days, sped up.', () => till(165));
await priority(0); await film('On Low nobody leaves any more.', () => till(230)); await film('On Low nobody leaves any more.', wait(2));
const video = p.video(); await context.close(); await browser.close();
const cut = parts.map(([a, b, n], i) => `[0:v]trim=${a}:${b},setpts=(PTS-STARTPTS)/${n}[p${i}]`).join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', await video.path(), '-filter_complex', `${cut};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=1,fps=25[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${parts.reduce((sum, [a, b, n]) => sum + (b - a) / n, 0).toFixed(1)} seconds`);
