// Films the page with captions, as it really runs: node docs/approvals/059-save-and-load/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
setTimeout(() => { console.error('took too long'); process.exit(1); }, 100_000).unref();
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const at = async (when) => { while (!when.test(await game.locator('.date').innerText())) await p.waitForTimeout(100); }, pace = (n) => p.evaluate((to) => set(to), n), tap = (what) => game.locator(what).first().click();
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{bottom:14px!important;font-size:18px!important;max-width:620px!important}' });
await game.getByText('Quick start').click(); await game.locator('.top').waitFor(); await p.waitForTimeout(700); const from = (Date.now() - opened) / 1000;
await pace(8); await show('A new game, sped up. Now there is a “Saves” button at the top right.', 3); await at(/Autumn · day [2-9]/); await pace(1);
await tap('.toSaves'); await show('The game waits while the saved games are open. Give the save a name.', 2); await game.locator('#saveName').fill(''); await game.locator('#saveName').pressSequentially('Before the first winter', { delay: 50 }); await tap('.now .btn'); await show('Saved. It stays until you delete it.', 3);
await tap('.saves .close'); await pace(8); await show('Time goes on, into the winter.', 3); await at(/Winter · day 1\d/); await pace(1); await show('Now we close the page without saving.', 2.5);
await p.evaluate(() => document.getElementById('away').click()); await show('', 0); await game.locator('.back').waitFor(); await show('Coming back: the game saved itself when the page closed.', 4);
await game.getByText('Go on', { exact: true }).click(); await game.locator('.top').waitFor(); await show('It goes on in winter, with the same messages and the same view of the map.', 4);
await tap('.toSaves'); await show('The winter was hard, so we go back to the save from autumn.', 3); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await game.getByLabel(/^Load Before/).click(); await game.locator('.saves').waitFor({ state: 'detached' }); await show('Autumn again. The winter was saved before we left it.', 4);
await tap('.toSaves'); await show('So both are here, and you can download each one as a file.', 4);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
