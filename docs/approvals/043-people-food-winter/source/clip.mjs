// Films the page with captions: node docs/approvals/043-people-food-winter/source/clip.mjs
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
// Lets days go by, three to a picture.
const pass = async (text, days) => { for (let i = 0; i < days; i += 3) await show(text, 0.1, () => p.evaluate(() => globalThis.alive.pass(3))); };
await show('Three camps of ten people. Only the food setting differs.', 4);
await pass('Fed and housed, they grow. People who are not needed for food build.', 45);
await pass('Winter: berries bring a quarter. The store runs down.', 15);
await show('Eight days of food were not quite enough. The amber marks are hungry days.', 5);
await pass('Six years go by …', 300);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('49 people, almost a village. The first and the last setting give the same.', 5.5);
await show('Save for winter: nobody goes hungry. With 0.5, no hands are left to build.', 6, () => p.click('[data-plan="0"]'));
await show('Full meals: hungry every winter, and some leave.', 5, () => p.click('[data-plan="2"]'));
await show('Three kinds of food: wild grain costs so much work that camps grow slower.', 6, async () => { await p.click('[data-plan="1"]'); await p.click('[data-foods="3"]'); });
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
