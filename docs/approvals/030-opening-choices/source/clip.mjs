// Films the page with captions: node docs/approvals/030-opening-choices/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 860 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => { document.getElementById('cap').hidden = false; return document.fonts.ready; });
const list = []; let total = 0;
const show = async (text, seconds, act = () => {}) => {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds;
};
const click = (name) => () => p.click(`[data-try=${name}]`), level = (area, to) => () => p.click(`[data-area=${area}][data-level=${to}]`);
await show('Skip the opening, and every people starts balanced.', 4.5);
await show('Now choose. Expansion comes first …', 1.6, level('expansion', 'high'));
await show('… and technology …', 1.4, level('technology', 'high'));
await show('… and trade matters less.', 1.6, level('trade', 'low'));
await show('Your people save food for winter.', 2.2, () => p.selectOption('#life-food', '0'));
await show('Start: your choices are in the world. Rivals stay balanced.', 5, () => p.click('#start'));
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: 1280, height: 860 } });
await show('The same choices again give exactly the same world.', 5, click('again'));
await show('Three High priorities are refused, and no world is made.', 5, click('three'));
await show('Lower one, and it starts.', 4, async () => { await level('culture', 'normal')(); await p.click('#start'); });
await show('A rival can have its own choices too, for later steps.', 5, click('rival'));
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
