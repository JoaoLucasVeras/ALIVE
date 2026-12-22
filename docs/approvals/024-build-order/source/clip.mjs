// Films the page with captions: node docs/approvals/024-build-order/source/clip.mjs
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
const go = (v) => p.evaluate((id) => { const box = document.querySelector(`#now .v[data-v="${id}"]`), s = document.getElementById('now'); s.scrollTop = box.offsetTop - s.offsetTop - 50; }, v), step = (id) => p.evaluate((x) => choose(x, 'now'), id), only = (k) => p.click(`#show [data-show=${k}]`);
await show('The old plan on the left, the new one beside it.', 4);
await show('39 steps are new: spreading, stages, war, great projects and more.', 4, () => only('fresh'));
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('0.5: the whole Stone era, from one camp to a tribe.', 4, async () => { await only('all'); await go('0.5'); await step('A39'); });
await show('0.6: metal, towns, and a rival to trade with.', 4, async () => { await go('0.6'); await step('A27'); });
await show('0.7: ships, cities, kingdoms and empires.', 4, async () => { await go('0.7'); await step('A45'); });
await show('0.8: war, and four ways to win. The first whole game.', 4, async () => { await go('0.8'); await step('A46'); });
await show('0.9 to 0.11: Renaissance, Industrial and Modern, one at a time.', 4, async () => { await go('0.9'); await step('A53'); });
await show('0.12: then friends join online.', 3.5, async () => { await go('0.12'); await step('A30'); });
await show('These steps start with a mockup you approve.', 4, async () => { await only('mockup'); await go('0.6'); await step('B15'); });
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} scenes, ${total} seconds`);
