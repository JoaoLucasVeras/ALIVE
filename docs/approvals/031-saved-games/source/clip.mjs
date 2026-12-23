// Films the page with captions: node docs/approvals/031-saved-games/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 860 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.evaluate(() => { alive.quick(); document.getElementById('cap').hidden = false; return document.fonts.ready; });
const list = []; let total = 0;
const show = async (text, seconds, name) => {
  await p.evaluate(async ([t, act]) => { if (act) await alive.run(act); document.getElementById('cap').textContent = t; document.activeElement.blur(); }, [text, name]);
  const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds;
};
const play = async (text, times) => { for (let i = 0; i < times; i++) await show(text, 1.1, 'play'); };
await show('A new world. Your people know only the land around their camp.', 3.5);
await play('The days pass, and scouts explore.', 3);
await show('Save. The whole world fits in a small file.', 4.5, 'save');
await play('Play on for 30 days.', 3); await show('Play on for 30 days.', 1.5);
await show('Load: back on day 31. The land found since then is unknown again.', 5, 'load');
await play('Play the same 30 days again …', 3);
await show('… and every day is exactly as it was the first time.', 5);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('A damaged file is refused. Your world stays as it is.', 4.5, 'damaged');
await show('So is a save from an older version, with the reason.', 5, 'older');
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
