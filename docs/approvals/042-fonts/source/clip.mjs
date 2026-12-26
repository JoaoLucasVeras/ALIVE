// Films the game without the internet, with captions, as it really runs: FONTCONFIG_FILE=…/fonts.conf node docs/approvals/042-fonts/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
await context.route(/^https?:/, (route) => route.abort());
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const press = (text) => game.getByText(text, { exact: true }).first().click({ force: true }), fonts = (on) => p.evaluate((on) => letters(on), on);
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{max-width:900px!important}' }); await game.locator('.setup').waitFor(); await fonts(false); await p.waitForTimeout(1000);
const from = (Date.now() - opened) / 1000;
await show('Without internet, until now: a system font takes over.', 4); await fonts(true); await show('Without internet, now: the letters of the approved look.', 4); await show('', 0);
await press('Continue'); await p.waitForTimeout(700); await press('Start the story'); await press('Skip story'); await game.locator('#nameText').fill(''); await show('Names in other languages keep the look too.', 0.5); await game.locator('#nameText').pressSequentially('Łódź', { delay: 300 }); await p.waitForTimeout(1800); await game.locator('.btn.main').click(); await show('', 0); await game.locator('.top').waitFor(); await p.waitForTimeout(2500);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('In the game, with the fonts…', 3); await fonts(false); await show('…without them, as before when offline…', 3.5); await fonts(true); await show('…and with them again. The names on the map change too.', 4);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
