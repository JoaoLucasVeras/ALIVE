// Films the page for the report as still pictures with captions: node docs/approvals/021-seven-eras/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => document.fonts.ready);
await p.addStyleTag({ content: 'main{padding-top:88px!important}#cap{position:fixed;inset:0 0 auto;z-index:9;background:#12221c;color:#fff;font:600 24px/1.3 "Space Grotesk",sans-serif;padding:18px 28px}' });
await p.evaluate(() => document.body.insertAdjacentHTML('afterbegin', '<div id="cap"></div>'));
const era = (id) => p.click(`[data-era=${id}]`), set = (key, to) => p.click(`[data-set=${key}][data-to=${to}]`);
const scenes = [
  ['The complete game has seven eras, from Stone to Modern.', 4, () => era('stone')],
  ['The Renaissance brings printing, banking and ocean voyages.', 4, () => era('renaissance')],
  ['The Industrial era brings steam, factories and railways.', 4, () => era('industrial')],
  ['But a people alone gets stuck there: its first buildings cannot be paid for.', 5, () => {}],
  ['If those cost what the era before paid, everything opens.', 5, () => set('olderPrice', true)],
  ['The Modern era ends with electricity, computers and data.', 4, () => era('modern')],
  ['On one continent, overseas crops stay out of reach.', 5, async () => { await era('renaissance'); await set('overseas', false); }],
];
let list = '';
for (const [i, [text, seconds, act]] of scenes.entries()) {
  await act(); await p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
  const path = join(dir, `${i}.png`); await p.screenshot({ path }); list += `file '${path}'\nduration ${seconds}\n`;
  if (i === 0) await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
  if (i === scenes.length - 1) list += `file '${path}'\n`;
}
await browser.close(); writeFileSync(join(dir, 'list'), list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list'), '-r', '25', '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
