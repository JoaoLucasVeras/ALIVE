// Films the page with captions, as it really runs: node docs/approvals/070-balance-harness/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage();
p.setDefaultTimeout(60_000); await p.goto(new URL('../play.html', import.meta.url).href); await p.waitForSelector('body[data-ready]'); await p.waitForTimeout(500);
const start = (Date.now() - opened) / 1000;
const say = (text) => p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = false; cap.textContent = t; }, text), wait = (seconds) => p.waitForTimeout(seconds * 1000);
const to = async (title) => { await p.evaluate((t) => { const at = [...document.querySelectorAll('section')].find((each) => each.querySelector('h2').textContent === t); scrollTo({ top: at.getBoundingClientRect().top + scrollY - 40, behavior: 'smooth' }); }, title); await wait(1); };
await say('The computer played 50 games, each with five peoples and 20 years long.'); await wait(4.5);
await to('How fast peoples grow'); await say('Every chart gives its numbers when you point at it.');
for (const year of [5, 10, 15, 20]) { await p.locator('.year').nth(year - 1).hover(); await wait(1.2); }
await p.mouse.move(5, 5); await to('What their village is good at'); await say('A farming village ends with about twice as many people as the others.'); await wait(4.5);
await to('When they reach each step'); await say('The early steps come at almost the same time in every game.'); await wait(5);
await to('What holds them back'); await say('From year 5 there is nothing left to learn, and from year 9 no room on the land.'); await wait(5);
await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await wait(1);
await say('Another way of life, in the same 50 worlds: full meals always.'); await p.click('[data-food="2"]'); await wait(4);
await p.click('[data-food="1"]'); await say('And you can play one more world yourself. Your browser plays all 20 years.'); await p.click('#more button');
await p.waitForFunction(() => /is in the charts, played/.test(document.getElementById('says').textContent)); await wait(4);
const end = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-to', String(end), '-i', await video.path(), '-r', '25', '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '3', '-i', file('../clip.mp4'), '-frames:v', '1', '-q:v', '3', file('../poster.jpg')]);
console.log(`${(end - start).toFixed(1)} seconds`);
