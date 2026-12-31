// Films the page with captions: node docs/approvals/049-building/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 780 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => { document.getElementById('cap').hidden = false; });
const list = []; let total = 0;
const show = async (text, seconds, act = () => {}) => {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds;
};
const press = (what, times = 1) => async () => { for (let i = 0; i < times; i++) await p.click(what); };
const run = async (text, count, step, seconds) => { for (let i = 0; i < count; i += step) await show(text, seconds, () => p.evaluate((n) => globalThis.alive.pass(n), step)); };
await show('Ten people live in tents. The tents are full, so nobody is born.', 4);
await run('A house costs 10 wood. Somebody cuts it, while the others find food.', 10, 1, 0.5);
await run('The wood is there, and the house goes up. It is three days of one person’s work.', 4, 1, 1.4);
await run('Five more people have room, so the village grows again.', 30, 3, 0.4);
await run('It builds the next house when its homes are nearly full.', 146, 4, 0.22);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('Now a farm goes to the top of the list. It costs 20 wood.', 3, press('[data-add=farm]'));
await run('The house behind it waits, so that the farm gets its wood first.', 14, 1, 0.5);
await run('The more people, the more often it needs a house.', 140, 4, 0.2);
const live = parseInt(await p.innerText('#count'), 10); console.log(live, 'people', await p.innerText('#date'));
await show(`Nearly six years on, ${live} people live here.`, 4);
await show('Without houses it stays at ten for ever.', 4, async () => { await press('#again')(); await press('[data-houses=no]')(); await p.evaluate(() => globalThis.alive.pass(340)); });
await show('In the game nobody builds yet. That starts with its AI.', 4);
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
