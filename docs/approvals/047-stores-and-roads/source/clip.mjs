// Films the page with captions: node docs/approvals/047-stores-and-roads/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 860 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => { document.getElementById('cap').hidden = false; });
const list = []; let total = 0;
const show = async (text, seconds, act = () => {}) => {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds;
};
const days = async (text, count, seconds) => { for (let i = 0; i < count; i++) await show(text, seconds, () => p.evaluate(() => globalThis.alive.pass(1))); };
await show('Two camps of one people, each with its own store.', 4.5);
await days('Every day some of the food in store goes bad: meat fastest, then berries.', 30, 0.2);
await days('Without a storehouse a camp keeps 50 of each good. More stays on the land.', 20, 0.25);
await days('In winter the hill camp has only game, and runs out first.', 68, 0.13);
await show('The hill camp is hungry.', 4);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('A road joins them: one store for both, from the next day.', 5, () => p.click('#road'));
await days('Now they eat from the same food, also when the next winter comes.', 55, 0.17);
await show('The road is cut: each side keeps goods by how many people live there.', 6, () => p.click('#road'));
await show('A storehouse makes room for 200 of each good.', 5, () => p.click('[data-house="0"]'));
await show('Pottery doubles the room for food, and food goes bad half as fast.', 5, () => p.click('[data-knows="pottery"]'));
await show('In the game no camp has a store yet. That starts with its AI.', 5);
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
