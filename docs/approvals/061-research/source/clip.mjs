// Films the page with captions, as it really runs: node docs/approvals/061-research/source/clip.mjs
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
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{left:37%!important;top:96px;bottom:auto!important;max-width:330px!important;font-size:18px!important}' });
await game.locator('.top').waitFor(); await p.waitForTimeout(700); const from = (Date.now() - opened) / 1000;
const inside = p.frames().find((f) => f !== p.mainFrame()), says = async (when) => { while (!when.test(await game.locator('#advisors').innerText())) await p.waitForTimeout(40); };
const go = async (when, fast) => { await pace(fast); await at(when); await pace(1); };
await game.getByText('Show status').click(); await show('World 7, the first day. Your people begin to learn foraging lore.', 4);
await show('Ten times faster. The Scholar’s line says how far they are.', 1); await go(/Winter · day 1[0-4]/, 10); await pace(6); await says(/We have learned foraging lore/); await pace(1); await show('About two minutes into a real game they know it, and find more berries.', 4);
await pace(1); await game.locator('#guidance').getByRole('group', { name: 'Technology focus' }).getByText('High').click(); await show('We set Technology to High. Now the goods for the next one come before most other work.', 5);
await show('Time runs on.', 1); await go(/Year 5 · Spring · day [1-9]/, 40); await show('Year 5. They know how to farm, and fields appear next to the camp.', 5);
await go(/Year 6 · Spring · day 1\d/, 40); await show('Year 6. Seven technologies learned, and wider fields.', 4);
await game.locator('#life-learning').selectOption('2'); await p.waitForTimeout(200); await game.locator('#life-learning').scrollIntoViewIfNeeded(); await show('The Learning way of life counts too. The panel says what each choice does.', 5);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
