// Films the game with captions, as it really runs: node docs/approvals/038-clicking/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1120, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = false; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const to = async (x, y, rest = 1.6) => { await p.mouse.move(x, y, { steps: 18 }); await p.evaluate(([a, b]) => { let m = document.getElementById('mouse'); if (!m) { m = document.createElement('div'); m.id = 'mouse'; m.style.cssText = 'position:fixed;z-index:9;width:0;height:0;border:9px solid transparent;border-left:15px solid #12221c;border-top:4px solid #12221c;pointer-events:none;filter:drop-shadow(0 0 1px #fff)'; document.body.append(m); } m.style.left = `${a}px`; m.style.top = `${b}px`; }, [x, y]); await p.waitForTimeout(rest * 1000); };
const click = async (x, y, rest = 2) => { await to(x, y, 0.2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(rest * 1000); };
const what = async (kind) => { await p.selectOption('#what', kind); await p.waitForTimeout(300); await game.locator('.right').waitFor({ timeout: 60_000 }); await p.waitForTimeout(1200); await p.frames().find((f) => f !== p.mainFrame()).evaluate(() => focus()); };
await p.goto(new URL('../play.html', import.meta.url).href); await game.locator('.top').waitFor(); await p.waitForTimeout(1200);
const from = (Date.now() - opened) / 1000;
await show('Rest the mouse on land: a small card tells what your people know.', 0.3); await to(480, 460); await to(560, 370); await to(640, 460);
await show('Click it for the whole story: ground, what is left, who claims it.', 0.3); await click(640, 460, 1); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await p.waitForTimeout(2500);
await show('Fog stays a secret.', 0.3); await click(915, 420, 2.5);
await what('madeup'); await show('With a made-up neighbour: both peoples claim this land.', 0.3); await click(830, 358, 4.5);
await show('Tab goes from settlement to settlement.', 0.3); for (let i = 0; i < 3; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(1900); }
await show('Esc clears the selection.', 0.3); await p.keyboard.press('Escape'); await p.waitForTimeout(2200);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
