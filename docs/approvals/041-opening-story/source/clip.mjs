// Films the opening with captions, as it really runs: node docs/approvals/041-opening-story/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const press = (text) => game.getByText(text, { exact: true }).click({ force: true }), main = () => game.locator('.btn.main').click();
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{left:auto!important;right:24px;top:20px;bottom:auto!important;transform:none!important;max-width:330px!important;font-size:17px!important}' }); await game.locator('.setup').waitFor(); await p.waitForTimeout(800); await press('Continue'); await p.waitForTimeout(700);
const from = (Date.now() - opened) / 1000;
await p.waitForTimeout(800); await press('Start the story'); await show('The story tells itself. Skip and Pause are always there.', 5); await show('', 0);
await game.locator('#nameText').waitFor(); await show('You name your people.', 1.5); await press('Suggest'); await p.waitForTimeout(900); await game.locator('#nameText').fill(''); await game.locator('#nameText').pressSequentially('Stonemere', { delay: 110 }); await p.waitForTimeout(600); await main(); await show('', 3); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await game.locator('.life').waitFor();
await show('The camp acts out the way of life you pick.', 1.5); for (const t of ['Mostly build and craft', 'Save for winter', 'Everyone tries new ideas', 'Welcome all']) { await press(t); await p.waitForTimeout(1700); } await main();
await show('Two areas can be High. The Steward stops a third.', 1.2); for (const i of [2, 5, 8]) { await game.locator('.areas input').nth(i).click({ force: true }); await p.waitForTimeout(1500); } await main();
await show('Your world is made, and the fog lifts from its real land.', 5); await show('', 0); await game.getByText('Start playing').waitFor(); await p.waitForTimeout(1800); await main(); await show('The game goes on from the same place, with your choices.', 5);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
