// Films the page with captions: node docs/approvals/029-fog-of-war/source/clip.mjs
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
const caption = (text) => p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
const show = async (text, seconds, act = () => {}) => { await act(); await caption(text); await shot(seconds); };
const click = (name) => () => p.click(`[data-try=${name}]`);
/** The scout walks to the end, or for some days, one picture for each day. */
const walk = async (text, seconds, most = 99) => { await caption(text); for (let i = 0; i < most && await p.evaluate(() => globalThis.alive.left()) > 0; i++) { await shot(0.35); await p.evaluate(() => globalThis.alive.days(1)); } await shot(seconds); };
await show('A new people sees its camp and 2 regions around it. All else is unknown.', 5, click('new'));
await p.click('[data-try=scout]'); await walk('A scout sees 2 regions around them. Land they leave behind stays on the map.', 2.5);
await show('Here they see another camp, and who holds the land.', 4);
await p.click('[data-try=back]'); await walk('Back home, that land is remembered. Who holds it today is not known.', 4);
await show('Holding land shows 1 region past its border.', 4, click('land'));
await show('Allies who share maps see through each other’s eyes.', 4.5, click('share'));
await show('When they stop, the land stays on the map.', 4, () => p.uncheck('#share'));
await show('Later, cartography can put coasts on the map without going there.', 4.5, click('coast'));
await p.evaluate(() => { document.getElementById('cap').hidden = true; }); await p.click('[data-try=back]'); await p.evaluate(() => globalThis.alive.days(5)); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
