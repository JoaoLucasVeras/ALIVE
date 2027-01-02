// Films the page with captions, as it really runs: node docs/approvals/065-technology-tree/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
setTimeout(() => { console.error('took too long'); process.exit(1); }, 110_000).unref();
const now = () => (Date.now() - opened) / 1000, cuts = [], show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const press = async (id) => { const to = game.locator(`.tree [data-id=${id}]`); await to.hover({ timeout: 2000 }).catch(() => {}); await to.evaluate((b) => b.click()); };
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{bottom:70px!important;max-width:640px!important;font-size:18px!important}' });
await p.evaluate(() => begin(12)); await game.locator('.top').waitFor(); await p.waitForTimeout(900); cuts.push(now());
await show('World 12. The Research box is there from the first day.', 3); cuts.push(now());
await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction(() => document.getElementById('skip').disabled, null, { polling: 50 }); await p.evaluate(() => set(1)); await p.waitForTimeout(300); cuts.push(now());
await show('Later they know three technologies. A press on the box opens the tree.', 3); await game.locator('.toTree').first().click();
await show('Green is known, purple is being learned. All seven eras are there.', 5);
await press('basket_weaving'); await show('Press one to see whether your people would pick it, and why.', 6); await press('agriculture'); await show('This one is on the way, but not first.', 5); await press('bronze_working'); await show('The lines show what it builds on, and what it leads to.', 5); await p.keyboard.press('Escape');
await p.evaluate(() => set(8)); await show('The game goes on behind it. Here time runs 8 times faster, and the tree follows.', 7); await p.evaluate(() => set(1));
await game.locator('.tree .priority .seg button').nth(2).click(); await show('The Technology priority is here too. It is the same one as in the guidance panel.', 4);
await game.locator('.tree').getByText('Whole tree').click(); await show('The whole tree, from Stone to Modern.', 4); await game.locator('.tree nav button').nth(3).click(); await show('One press goes to an era.', 4); await p.keyboard.press('Escape'); await show('And back to the map.', 2); cuts.push(now());
const video = p.video(); await context.close(); await browser.close(); const [a, b, c, d] = cuts;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', await video.path(), '-filter_complex', `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[x];[0:v]trim=${b}:${c},setpts=(PTS-STARTPTS)/4[y];[0:v]trim=${c}:${d},setpts=PTS-STARTPTS[z];[x][y][z]concat=n=3:v=1,fps=25[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(b - a + (c - b) / 4 + d - c).toFixed(1)} seconds`);
