// Films the page with captions: node docs/approvals/027-fair-starts/source/clip.mjs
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
const find = (id) => p.selectOption('#find', id);
await show('Every people now has a place to begin.', 4, () => make('medium', 'continent', 6));
await p.evaluate(() => { document.getElementById('cap').hidden = true; }); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await p.evaluate(() => { document.getElementById('cap').hidden = false; });
await show('Wood, stone, clay and food lie within two steps.', 4, () => p.getByRole('button', { name: 'Show start 4' }).click());
await show('Tin is rare, and about as far for everybody.', 4, async () => { await make('medium', 'continent', 6); await find('tin_ore'); });
await show('Horses live on plains.', 3, () => find('horses'));
await show('Amber lies on cold coasts.', 3, () => find('amber'));
await show('Spices grow in tropical lands.', 3, () => find('spices'));
await show('Dark diamonds are small independent peoples: one for every 50 regions.', 4, () => find(''));
await show('This would be one for every 25, the old plan.', 3, () => p.selectOption('#per', '25'));
await show('Triangles are special sites.', 3, () => p.selectOption('#per', '50'));
await show('Several continents.', 2.5, () => make('medium', 'continents', 5));
await show('Islands. Nobody begins on a tiny one.', 3, () => make('medium', 'islands', 1));
await show('A huge world with 16 peoples.', 3, () => make('huge', 'continent', 2));
await show('Look through 12 at a time.', 4, async () => { await make('medium', 'continent', 1); await p.click('#twelve'); });
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} scenes, ${total} seconds`);
