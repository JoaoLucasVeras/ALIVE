// Films the page with captions: node docs/approvals/026-map-generator/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => { document.getElementById('cap').hidden = false; }); await p.evaluate(() => document.fonts.ready);
const list = []; let total = 0;
/** A still scene is one picture held for its seconds, which is quick to film. */
const show = async (text, seconds, act = () => {}) => {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text); await p.waitForTimeout(100);
  const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 92 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds;
};
const make = async (size, shape, seed) => { await p.selectOption('#size', size); await p.selectOption('#shape', shape); await p.fill('#seed', String(seed)); await p.locator('#seed').blur(); };
await show('A new map for each game. This is a medium world with one continent.', 4.5, () => make('medium', 'continent', 6));
await p.evaluate(() => { document.getElementById('cap').hidden = true; }); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await p.evaluate(() => { document.getElementById('cap').hidden = false; });
for (const seed of [7, 8, 9]) await show('Another world number gives another map.', 1.6, () => make('medium', 'continent', seed));
await show('Several continents, with sea between them.', 3.5, () => make('medium', 'continents', 5));
await show('Islands.', 3, () => make('medium', 'islands', 1));
await show('Cold in the north, tropical in the south.', 3.5, async () => { await make('medium', 'continent', 6); await p.selectOption('#view', 'heat'); });
await show('Some places are dry and others are wet.', 3.5, () => p.selectOption('#view', 'rain'));
await show('Rivers run from high ground to the sea or a lake.', 4, async () => { await p.selectOption('#view', 'ground'); await p.click('#in'); await p.click('#in'); });
await show('Every world has a small, warm land across the ocean.', 4, async () => { await make('medium', 'continent', 2); });
await show('Small, medium, large, and the optional huge.', 1.8, () => make('small', 'continent', 3));
for (const size of ['medium', 'large', 'huge']) await show('Small, medium, large, and the optional huge.', 1.8, () => make(size, 'continent', 3));
await show('Look through 12 at a time.', 4, async () => { await make('medium', 'continent', 1); await p.click('#twelve'); });
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} scenes, ${total} seconds`);
