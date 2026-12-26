// Films the game with captions, as it really runs: node docs/approvals/039-top-bar/source/clip.mjs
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
const width = (px) => p.evaluate((w) => { const f = document.getElementById('frame'); f.style.cssText = `flex:1;border:0;transition:width 1.6s;width:${w}px;margin:0 auto`; }, px);
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}' }); await game.locator('.top').waitFor(); await width(1280); await p.waitForTimeout(1200);
const from = (Date.now() - opened) / 1000;
await show('The real game: your people, their era and the date, straight from the world.', 5);
await show('Double speed, and pause.', 0.4); await game.getByLabel('Double speed').click(); await p.waitForTimeout(3000); await game.getByLabel('Pause').click(); await p.waitForTimeout(1800);
await p.evaluate(() => { const s = document.getElementById('what'); s.value = 'later'; s.onchange(); }); await p.waitForTimeout(400); await game.locator('.top').waitFor();
await show('With made-up stores, as they will look later on.', 3.5); await game.locator('.top .low').first().waitFor({ state: 'attached' });
await show('15 days before something runs out, its box turns orange.', 3); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await width(900); await show('Less room: warnings stay, the rest goes behind a button.', 3); await game.locator('.more').click(); await p.waitForTimeout(3000); await p.keyboard.press('Escape');
await width(390); await show('The same on a phone.', 3); await game.locator('.more').click(); await p.waitForTimeout(3000);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
