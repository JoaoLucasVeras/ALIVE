// Films the page with captions, by stepping its clock: node docs/approvals/023-knowledge-projects/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), FPS = 12;
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => document.fonts.ready); await p.evaluate(() => { page.freeze(); document.getElementById('cap').hidden = false; document.getElementById('view').hidden = true; });
let n = 0;
const film = async (text, seconds, act = () => {}) => {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  for (let i = 0; i < seconds * FPS; i++) { await p.evaluate((s) => page.advance(s), 1 / FPS); await p.screenshot({ path: join(dir, `${String(n++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 }); }
};
const era = (id) => p.click(`#eras [data-id=${id}]`);
const all = (on) => p.evaluate((want) => { if (document.getElementById('all').hidden === want) document.getElementById('view').click(); }, on);
await film('Every era from Bronze on has a great project of its own.', 4, () => all(true));
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await film('In a medium game, finishing the Great Library wins.', 3, async () => { await all(false); await era('great_library'); await p.click('[data-goal=yes]'); });
await film('It takes a year, and uses a little of everything each day.', 5, () => p.click('#play'));
await film('If the glass runs out, the work waits for it.', 4, () => p.click('[data-out=glass]'));
await film('Trade for more, and it goes on.', 7.4, () => p.click('[data-out=glass]'));
await film('Finished. Your people win by Knowledge.', 3);
await film('When it is not the goal, you build it for a lasting reward.', 5, async () => { await era('great_observatory'); await p.click('[data-goal=no]'); await p.click('#play'); });
await film('But hold on to the place. If it is lost, so is the work.', 4, () => p.click('#lose'));
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${n} pictures, ${(n / FPS).toFixed(0)} seconds`);
