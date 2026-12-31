// Films the page with captions: node docs/approvals/048-crafting/source/clip.mjs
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
const days = async (text, count, seconds) => { for (let i = 0; i < count; i++) await show(text, seconds, () => p.evaluate(() => globalThis.alive.pass(1))); };
const press = (what, times = 1) => async () => { for (let i = 0; i < times; i++) await p.click(what); };
await show('Five people in one hut. One stone and one wood make one flint tool.', 5);
await days('Each batch is two days of one person’s work, so five people make 2.5 a day.', 5, 1);
await days('Only one batch of materials comes each day. The hut runs short and says what is missing.', 10, 0.6);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('Now materials for three batches come each day.', 3, press('[data-more=supply]', 2));
await days('Everybody works again.', 10, 0.4);
await show('Three more people. But one hut has only five places.', 1, press('[data-more=people]', 3));
await days('Three more people. But one hut has only five places.', 3, 1.3);
await show('A second hut gives them a place.', 1, press('[data-more=buildings]'));
await show('A second hut gives them a place.', 1, press('[data-more=supply]', 2));
await days('A second hut gives them a place.', 8, 0.5);
await show('Planks can also be made without a sawmill, four times slower.', 3, async () => { await p.selectOption('#good', 'planks'); await press('[data-less=buildings]', 2)(); });
await days('Planks can also be made without a sawmill, four times slower.', 20, 0.25);
await show('In the game nobody crafts yet. That starts with its AI.', 5);
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
