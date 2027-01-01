// Films the page with captions, as it really runs: node docs/approvals/054-living-map/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage(), game = p.frameLocator('#frame');
const show = async (text, seconds) => { await p.evaluate((t) => { const cap = document.getElementById('cap'); cap.hidden = !t; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
const fast = (n) => p.evaluate((n) => set(n), n), people = () => game.locator('.top').innerText().then((t) => Number(t.match(/People\s+(\d+)/)?.[1]));
await p.goto(new URL('../play.html', import.meta.url).href); await p.addStyleTag({ content: 'form{display:none!important}#cap{max-width:900px!important}' }); await game.locator('.top').waitFor();
const inside = p.frames().find((f) => f !== p.mainFrame()), at = (x, y, zoom) => inside.evaluate(([x, y, z]) => { globalThis.HOME ??= { x: CAMERA.x, y: CAMERA.y }; CAMERA.zoomTo(z); CAMERA.lookAt(HOME.x + x, HOME.y + y); }, [x, y, zoom]);
const date = (text) => inside.waitForFunction((t) => { const day = (s) => { const [, y, n, d] = s.match(/Year (\d+) · (\w+) · day (\d+)/) ?? [0, 0, '', 0]; return y * 60 + ['Spring', 'Summer', 'Autumn', 'Winter'].indexOf(n) * 15 + Number(d); }; return day(document.querySelector('.top').innerText) >= day(t); }, text, { timeout: 90_000 });
await at(0, 10, 2.4); await fast(1); const from = (Date.now() - opened) / 1000;
await show('Everybody does the job that the numbers say: picking berries, cutting wood, hunting.', 9); await show('They walk there, work, and carry home what they found.', 11);
await fast(10); await show('Ten times as fast: the camp grows, and summer comes.', 5); await at(0, 0, 1.7); await date('Year 1 · Autumn · day 4'); await fast(1); await show('Autumn. Leaves turn, and the fields are cut.', 9);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await fast(4); await date('Year 1 · Winter · day 1'); await show('The first snow comes over five days.', 5); await fast(1); await show('In winter every home has its fire going.', 9);
await fast(20); await at(20, -50, 1); await show('More places, and roads between them.', 1); await date('Year 2 · Summer · day 1'); await fast(1); await show('People carry goods from store to store.', 10);
await inside.evaluate(() => wheel()); await p.waitForTimeout(1500); await at(20, -50, 1.4); await show('Once they know the wheel, they use carts.', 11);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
