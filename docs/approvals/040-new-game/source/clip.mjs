// Films the game with captions, as it really runs: node docs/approvals/040-new-game/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = false; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const press = (text) => game.getByText(text, { exact: true }).click({ force: true }), turn = (name) => game.getByRole('switch', { name }).click({ force: true }), more = (name) => game.getByRole('button', { name }).click();
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{left:29%!important;max-width:400px!important}' }); await game.locator('.setup').waitFor(); await p.waitForTimeout(1500);
const from = (Date.now() - opened) / 1000;
await show('A new game begins here: what kind of world?', 3.5); await press('Small'); await p.waitForTimeout(1300); await press('Large'); await p.waitForTimeout(1500);
await show('What the game cannot play yet is grey and says so.', 4); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('Type a world number, or press New.', 1); await more('New world number'); await p.waitForTimeout(900); await game.locator('#worldNumber').fill(''); await game.locator('#worldNumber').pressSequentially('2026', { delay: 180 }); await p.waitForTimeout(900);
await press('Continue'); await show('The ways to win are shown, but come later.', 4); await press('Start the story'); await game.locator('.top').waitFor(); await show('Your world is made, and the game begins.', 4.5);
await p.evaluate(() => { document.getElementById('cap').hidden = true; show('?later'); }); await p.waitForTimeout(500); await game.locator('.setup').waitFor(); await show('The same screens as they will be, with every choice open.', 2.5);
await press('Islands'); await p.waitForTimeout(900); await more('Less: rivals'); await p.waitForTimeout(700); await press('Fierce'); await p.waitForTimeout(1200); await press('Continue'); await p.waitForTimeout(1200); await press('Long'); await p.waitForTimeout(1100); await more('More: people'); await p.waitForTimeout(900);
for (const way of ['Prosperity', 'Knowledge', 'Influence']) { await turn(way); await p.waitForTimeout(500); } await turn('Conquest'); await show('One way to win always stays on.', 3);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
