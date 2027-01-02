// Films the page with captions, as it really runs: node docs/approvals/067-claims/source/clip.mjs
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
const until2 = async (when) => { while (!when.test(await p.locator('#why').textContent())) await p.waitForTimeout(60); }, all = /^(?!.*%).*yours.*$/s;
const out = async () => { for (let i = 0; i < 3; i++) { await game.locator('#game').press('-'); await p.waitForTimeout(150); } }, tribe = () => p.evaluate(() => document.getElementById('tribe').click()), pace = (n) => p.evaluate((x) => set(x), n);
await begin('12'); await out();
await film('A band holds only the land it stands on. We skip to 80 people.', wait(3)); await film('A band holds only the land it stands on. We skip to 80 people.', skip(79), 4);
await film('80 people in a village, and still one region. That does not change.', wait(4));
await pace(4); await tribe(); await film('Now they become a tribe. The land around them slowly becomes theirs.', () => until2(/yours/));
await film('Where they work it takes 15 days, and elsewhere 30.', () => until2(all));
await pace(1); await film('The border is whole.', wait(4));
await film('With more than 100 people, the village spreads inside its border.', async () => { await p.evaluate(() => document.getElementById('skip').click()); await until2(/covers 2/); }, 3); await pace(4);
await film('A larger village reaches further, so the border moves out.', () => until2(all), 2); await film('A larger village reaches further, so the border moves out.', wait(4));
await begin('12&near'); await out(); await film('A test with a neighbour two regions away.', wait(2)); await film('A test with a neighbour two regions away.', skip(79), 5);
await tribe(); await pace(4); await film('Both become tribes.', () => until2(all), 2);
await film('What both claim stays nobody’s, for now. Winning it is a later step.', wait(6));
const video = p.video(); await context.close(); await browser.close();
const cut = parts.map(([a, b, n], i) => `[0:v]trim=${a}:${b},setpts=(PTS-STARTPTS)/${n}[p${i}]`).join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', await video.path(), '-filter_complex', `${cut};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=1,fps=25[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${parts.reduce((sum, [a, b, n]) => sum + (b - a) / n, 0).toFixed(1)} seconds`);
