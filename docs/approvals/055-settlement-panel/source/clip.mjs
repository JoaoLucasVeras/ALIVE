// Films the page with captions, as it really runs: node docs/approvals/055-settlement-panel/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame'), panel = game.locator('#settlement');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const world = async (n) => { await show('', 0); await p.evaluate((n) => begin(n), n); await p.waitForTimeout(1500); await panel.waitFor(); }, down = (to) => panel.evaluate((e, y) => e.scrollTo({ top: y, behavior: 'smooth' }), to);
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{left:41%!important;max-width:560px!important}' });
await world(1); await p.waitForTimeout(1500); const from = (Date.now() - opened) / 1000;
await show('A new camp: what it needs next, its food, homes and work.', 6); await p.evaluate(() => set(4)); await show('The numbers follow the world, day by day.', 7); await p.evaluate(() => set(1));
await world(3); await show('A village of 68 people, with workshops.', 5); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await down(210); await show('Under each kind of work: what people gather and make.', 6);
await down(900); await show('Everything in store, in three groups. Full means that more would be lost.', 7);
await game.locator('body').press('Tab'); await game.locator('body').press('Tab'); await show('Oakridge, the second place.', 3); await down(900); await show('It shares one store with Ashvale, by road.', 6);
await world(4); await show('A camp that saved too little for winter.', 7); await world(7); await show('Your game now: nobody has work until the AI is built, item 55.', 6);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
