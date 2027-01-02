// Films the page with captions, as it really runs: node docs/approvals/063-villages/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
setTimeout(() => { console.error("took too long"); process.exit(1); }, 230_000).unref();
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const at = async (when) => { while (!when.test(await game.locator('.top').innerText())) await p.waitForTimeout(100); }, pace = (n) => p.evaluate((to) => set(to), n);
const ready = async () => { await game.locator('.top').waitFor(); await p.waitForTimeout(700); }, go = async (when, fast) => { await pace(fast); await at(when); await pace(1); };
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form,#why{display:none!important}#cap{top:80px;bottom:auto!important;max-width:520px!important;font-size:18px!important}' });
await ready(); const from = (Date.now() - opened) / 1000;
const village = async () => { await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction(() => document.getElementById('skip').disabled, null, { polling: 50 }); await p.evaluate(() => set(1)); };
await show('World 12, a land of plains. Ten people begin. We skip almost five years.', 2); await village();
await show('50 people, a storehouse and food for 15 days. The camp is a village now.', 5); await show('Plains lie all around it, so it turns to farming. The panel on the right says what that gives.', 6);
await show('Now Technology goes to High.', 1); await game.locator('#guidance').getByRole('group', { name: /Technology/i }).getByText('High').click(); await p.waitForTimeout(3500);
await show('The village begins to change. That takes a year, and it stays good at farming until then.', 6);
await pace(12); for (const end = Date.now() + 25000; !/Good at\s*Learning/i.test(await game.locator('#settlement').innerText()) && Date.now() < end;) await p.waitForTimeout(100); await pace(1); await show('A year later it is a place of learning.', 5);
for (const [world, text] of [[13, 'World 13, a land of forests. This village turns to timber.'], [6, 'World 6, a land of hills. This one turns to mining.']]) { await show('', 0); await p.evaluate((n) => begin(n), world); await ready(); await show('Another world', 0); await village(); await show(text, 5); }
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
