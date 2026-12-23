// Films the page with captions: node docs/approvals/032-fast-fingerprint/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 960 } });
const ready = () => p.waitForFunction(() => !alive.busy(), null, { timeout: 90_000 });
await p.goto(new URL('../play.html', import.meta.url).href); await ready(); await p.evaluate(() => { document.getElementById('cap').hidden = false; return document.fonts.ready; });
const list = []; let total = 0;
const show = async (text, seconds) => {
  await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds;
};
await show('A large world in a full late game. Once a day the game makes a code of all of it.', 5);
await show('Before: everything in one tick. The game stopped for a moment, every two seconds.', 5.5);
await show('Now: a twentieth in each tick, far below the goal of 10 ms.', 5.5);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
for (let i = 0; i < 4; i++) { await p.click('#one'); await show('Add 1 to any number, and the code is a different one.', 2); }
await p.click('#many'); await ready(); await show('200 changes, one at a time. All noticed.', 4);
await p.selectOption('#size', 'huge'); await ready(); await show('A huge world gives the same code here as on the computer that built the page.', 5.5);
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
