// Films the page with captions: node docs/approvals/046-gathering-and-tools/source/clip.mjs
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
const days = async (text, count, seconds, each = 1) => { for (let i = 0; i < count; i += each) await show(text, seconds, () => p.evaluate((n) => globalThis.alive.pass(n), each)); };
await show('The same camp of ten twice: by hand, and with flint tools.', 4.5);
await days('Every day they bring home food, wood and stone, never more than the land has.', 20, 0.3);
await days('Flint tools make all work 1.25 times as fast. A few people keep making new ones.', 25, 0.24);
await days('In winter hunters and pickers bring less. Hides come home with the game.', 15, 0.35);
await show('After a year: more wood, even after paying for the tools.', 5);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('Now they stop making tools.', 3.5, () => p.click('#stop'));
await days('What is left wears out, and work slows down to the old pace.', 40, 0.2);
await show('No tools: everybody works by hand again.', 4.5);
await show('They start again.', 3, () => p.click('#stop'));
await days('The first new tools bring the pace back.', 20, 0.25);
await show('In the game nobody works yet. That starts when its AI makes the plans.', 5.5);
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
