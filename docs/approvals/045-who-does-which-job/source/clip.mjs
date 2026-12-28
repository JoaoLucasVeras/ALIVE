// Films the page with captions: node docs/approvals/045-who-does-which-job/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => { document.getElementById('cap').hidden = false; });
const list = []; let total = 0;
const show = async (text, seconds, act = () => {}) => {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds;
};
// Lets the place grow, one person to a picture.
const grow = async (text, to, seconds) => { for (;;) { const now = await p.evaluate(() => globalThis.alive.state.people); if (now >= to) return; await show(text, seconds, () => p.evaluate((n) => globalThis.alive.set(n), now + 1)); } };
await show('A camp of ten. Six can work, the others are children and elders.', 4.5);
await show('Its plan gives every job a share. Rounding each alone would need eight people.', 5.5);
await show('The game never gives out more than there are: six workers, each with one job.', 5);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await grow('As it grows, each new worker goes to the job that is furthest behind.', 50, 0.3);
await grow('Nobody is taken away from another job.', 80, 0.15);
await show('Another plan: mostly building. People change jobs the next morning.', 5, () => p.click('[data-plan="build"]'));
await show('In a town the shares fit almost exactly.', 4.5, () => p.click('[data-size="234"]'));
await show('Without a plan nobody works. That is still so in the game, until its AI is built.', 5.5, () => p.evaluate(() => { globalThis.alive.state.shares = [0, 0, 0, 0, 0, 0]; globalThis.alive.draw(); }));
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
