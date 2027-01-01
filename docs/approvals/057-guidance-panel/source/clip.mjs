// Films the page with captions, as it really runs: node docs/approvals/057-guidance-panel/source/clip.mjs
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
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{left:40%!important;max-width:520px!important}' });
await game.locator('.top').waitFor(); await p.waitForTimeout(2500); const from = (Date.now() - opened) / 1000;
const panel = game.locator('#guidance'), choose = (area, choice) => game.locator(`#life-${area}`).selectOption(choice), says = async (when) => { while (!when.test(await panel.innerText())) await p.waitForTimeout(40); };
await pace(40); await show('World 7. We skip ahead to year 4, with about 25 people.', 1); await at(/Year 4/); await pace(1); await show('On the right, the reasons for what each person does now.', 5);
await choose('work', '2'); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await show('We choose “Mostly build and craft”. The panel answers at once.', 6); await says(/Settling in/); await show('From the next morning the new way settles in, a little every day.', 5);
await pace(4); await show('Four times faster, until it has settled in.', 1); await says(/Settled in/); await pace(1); await show('Settled in. Those with time to spare now fetch wood instead of extra food.', 6);
await choose('food', '0'); await show('A second change: “Save for winter”.', 6);
await panel.evaluate((e) => (e.scrollTop = 0)); await game.getByRole('group', { name: 'Expansion focus' }).getByText('High').click(); await show('Priorities can be set, but they count later, and the panel says so.', 7);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
