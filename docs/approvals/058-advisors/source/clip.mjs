// Films the page with captions, as it really runs: node docs/approvals/058-advisors/source/clip.mjs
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
await show('World 7, the first day. Nothing is in store, so the first news is urgent.', 4); await says(/Steward\s*Over/); await show('The danger has passed. The news moves down into the list, marked “Over”.', 4);
await pace(6); await show('Six times faster. The Steward says what your people do, and why.', 3); await at(/Autumn · day 4/); await pace(1);
await inside.evaluate(() => CAMERA.glideTo(CAMERA.x + 420, CAMERA.y - 160)); await show('Looking elsewhere? Click a message, and the map goes there.', 3); await game.locator('.feed button.msg').first().click(); await p.waitForTimeout(3000);
await pace(6); await show('Winter comes. On the right, the reasons that the messages are made from.', 2); await at(/Winter · day 1[45]/); await pace(1); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await show('Food and tools both run short. Urgent news stays on top, and the game goes on.', 6);
await pace(6); await show('Spring.', 2); await at(/Year 2 · Spring · day 1\d/); await pace(1); await game.locator('#life-food').selectOption('0'); await show('We choose “Save for winter”. The Steward answers within a minute.', 3); await pace(6); await says(/You chose/); await pace(1); await show('“You chose…” says what your people do with it.', 5);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
