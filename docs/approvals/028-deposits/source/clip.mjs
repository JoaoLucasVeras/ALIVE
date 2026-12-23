// Films the page with captions: node docs/approvals/028-deposits/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => { document.getElementById('cap').hidden = false; return document.fonts.ready; });
const list = []; let total = 0;
const shot = async (seconds) => { const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds; };
/** A caption, then the days that pass while it is shown, in steps of a few days. */
const show = async (text, seconds, act = () => {}, days = 0, by = 4) => {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  if (days === 0) return shot(seconds);
  await shot(1); for (let i = 0; i < days; i += by) { await p.evaluate((n) => globalThis.alive.days(n), by); await shot(0.1); } return shot(seconds);
};
const example = (name) => async () => { await p.click(`[data-try=${name}]`); await p.click('#play'); };
await show('Every forest, herd, quarry and vein now holds an amount.', 4);
await show('Five workers cut only what grows back.', 2, example('five'), 120);
await show('Fifteen cut faster, and the forest shrinks.', 2.5, example('fifteen'), 108, 3);
await p.evaluate(() => { document.getElementById('cap').hidden = true; }); await p.evaluate(() => scrollTo(0, 0));
await p.click('[data-try=fifteen]'); await p.click('#play'); await p.evaluate(() => globalThis.alive.days(60)); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await p.evaluate(() => { document.getElementById('cap').hidden = false; }); await p.evaluate(() => globalThis.alive.days(48));
await show('Leave it alone, and it comes back in 200 days.', 2.5, async () => { for (let i = 0; i < 15; i++) await p.getByRole('button', { name: 'Forest: fewer workers' }).click(); }, 200, 5);
await show('A quarry never does. When it is empty, it is empty for good.', 3, example('quarry'), 176, 4);
await show('Farmed soil tires a little every day, and recovers when it rests.', 3, example('field'), 600, 12);
await show('Ore stays hidden until a people learns Prospecting.', 3, async () => { await p.click('#again'); await p.selectOption('#show', 'copper_ore'); });
await show('Now it can find copper.', 3, () => p.selectOption('#knows', '1'));
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
