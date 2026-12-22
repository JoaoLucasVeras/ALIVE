// Films the page with captions: node docs/approvals/025-map-state/source/clip.mjs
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
const at = (id) => p.locator(`#map .hex[data-id="${id}"]`).click(), press = (name) => p.getByRole('button', { name, exact: true }).click();
await show('A new world on the small test map: 140 regions.', 4);
await show('Each region knows its ground, climate, rivers, coast and special site.', 4.5, () => at(80));
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await show('Make it again with the same settings: the same fingerprint.', 4, () => press('Make the world'));
await show('Another world number: a different fingerprint.', 4, async () => { await p.fill('#seed', '7'); await press('Make the world'); });
await show('It can record who holds a region.', 3.5, async () => { for (const id of [59, 45, 60]) { await at(id); await press('People 1 holds it'); } });
await show('And how strong each claim on it is.', 3.5, () => press('People 2 claims it'));
await show('And what each people has seen of the world.', 4.5, async () => { await press('People 1 sees it'); await at(46); await press('People 1 sees it'); await p.selectOption('#eyes', '0'); });
await show('People 2 has seen nothing yet.', 3, () => p.selectOption('#eyes', '1'));
await show('A map with a mistake is refused, and it says where.', 4.5, async () => { await p.selectOption('#eyes', '-1'); await press('River on one bank'); await p.evaluate(() => scrollTo(0, 999)); });
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} scenes, ${total} seconds`);
