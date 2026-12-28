// Films version 0.3 as it really runs, without the internet: node docs/approvals/044-version-0-3/source/clip.mjs
// The computer that films has no graphics card and draws slowly, so each part is played back faster to a normal pace.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), here = (path) => new URL(path, import.meta.url);
const dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage();
p.setDefaultTimeout(60_000); await context.route(/^https?:/, (route) => route.abort());
const parts = [], part = (speed) => parts.push([(Date.now() - opened) / 1000, speed]);
const wait = (seconds) => p.waitForTimeout(seconds * 1000), press = (text) => p.getByText(text, { exact: true }).first().click({ force: true }), main = () => p.locator('.story .btn.main').click({ force: true });
const say = (text) => p.evaluate((t) => { let cap = document.getElementById('cap'); if (!cap) { cap = Object.assign(document.createElement('div'), { id: 'cap' }); cap.style.cssText = 'pointer-events:none;position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#12221c;color:#fff;font:600 20px/1.3 "Space Grotesk",sans-serif;padding:10px 20px;border-radius:12px;width:max-content;max-width:900px;z-index:99'; document.body.append(cap); } cap.hidden = !t; cap.style.display = t ? '' : 'none'; cap.textContent = t; }, text);
await p.goto(here('../../../versions/0.3/v03.html').href); await p.locator('.setup').waitFor(); await p.locator('#worldNumber').fill('482913'); await wait(1);
part(1); await say('Choose a world. A new one is made for every game.'); await wait(3.5); await say(''); await press('Continue'); await wait(1.5); await press('Start the story');
part(2.5); await p.locator('#nameText').waitFor(); await p.locator('#nameText').fill('');
part(1); await say('Name your people.'); await p.locator('#nameText').pressSequentially('Stonemere', { delay: 130 }); await wait(1); await say(''); await main();
part(3); await p.locator('form.life').waitFor(); await wait(1.5);
part(1); await say('Choose how they live. The camp changes with your choices.'); await wait(1); await press('Mostly build and craft'); await wait(2); await press('Everyone tries new ideas'); await wait(2); await main(); await wait(0.6); await say('Raise up to two priorities to High.'); await p.locator('.story').getByText('High', { exact: true }).nth(1).click({ force: true }); await wait(2.5); await say(''); await main();
part(3); await p.getByText('Start playing').waitFor(); await wait(2);
part(1); await press('Start playing'); await p.locator('.top').waitFor(); await wait(2); await say('Point at land for a short note, click it for more.');
await p.mouse.move(800, 250, { steps: 8 }); await wait(1.5); await p.mouse.click(800, 250); await wait(3); await p.mouse.move(640, 600); await p.keyboard.press('Escape');
await say('Zoom out: the fog hides the rest of the world.'); await p.locator('.map, #panels').first().waitFor(); await press('Regional'); await wait(3); await press('Strategic'); await wait(3); await press('Close'); await wait(2);
await say('Orders and a living camp come next, in version 0.4 and later.'); await wait(3.5); part(0);
const video = p.video(); await context.close(); await browser.close();
const cut = parts.slice(0, -1).map(([from, speed], i) => `[0:v]trim=${from}:${parts[i + 1][0]},setpts=(PTS-STARTPTS)/${speed},fps=25[p${i}]`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', await video.path(), '-filter_complex', `${cut.join(';')};${cut.map((_, i) => `[p${i}]`).join('')}concat=n=${cut.length}[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', fileURLToPath(here('../../../versions/0.3/v03-clip.mp4'))]);
console.log(parts.map(([from, speed]) => `${from.toFixed(1)}s ×${speed}`).join('  '));
