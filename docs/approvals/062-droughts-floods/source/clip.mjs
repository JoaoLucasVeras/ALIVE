// Films the page with captions, as it really runs: node docs/approvals/062-droughts-floods/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
setTimeout(() => { console.error("took too long"); process.exit(1); }, 110_000).unref();
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const at = async (when) => { while (!when.test(await game.locator('.top').innerText())) await p.waitForTimeout(100); }, pace = (n) => p.evaluate((to) => set(to), n);
const ready = async () => { await game.locator('.top').waitFor(); await p.waitForTimeout(700); }, go = async (when, fast) => { await pace(fast); await at(when); await pace(1); };
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form,#why{display:none!important}#cap{top:80px;bottom:auto!important;max-width:520px!important;font-size:18px!important}' });
await ready(); const from = (Date.now() - opened) / 1000;
await show('World 9. We skip the first year and a half.', 1); await go(/Year 2 · Summer · day (9|1[0-4])/, 40); await show('Five days before, the Steward warns. People gather more food.', 7);
await show('The drought is here. The plants and the soil dry out day by day.', 1); await go(/Autumn · day 1[0-5]/, 2); await show('For one season, this land gives no food. They live from their store.', 5);
await go(/Winter · day [1-3]\b/, 4); await show('It rains again, and the land comes back.', 2); await go(/Winter · day ([89]|1\d)/, 3);
await show('World 93, a flood.', 0); await p.evaluate(() => begin(93)); await ready(); await go(/Year 2 · Spring · day [1-6]\b/, 40); await show('In spring the river rises. Again there is a warning.', 6);
await show('The water covers the land beside the river for eight days. Tents and huts stay dry.', 1); await go(/Spring · day 1[1-5]/, 1.5); await p.waitForTimeout(2000);
await show('When the water goes, it leaves rich soil. Farms on it grow more for a year.', 1); await go(/Summer · day [4-9]/, 2); await p.waitForTimeout(3000);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
