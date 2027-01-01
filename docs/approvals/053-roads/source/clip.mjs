// Films the page with captions, as it really runs: node docs/approvals/053-roads/source/clip.mjs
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
await at(-40, -150, 1.5); await fast(20); await inside.waitForFunction(() => globalThis.FRONT, null, { timeout: 60_000 }); await fast(1);
const from = (Date.now() - opened) / 1000;
await show('A second place was founded. Its road is begun: dashes show where it will go.', 6); await show('Two people work at the front. A third one brings the stones.', 10);
await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 }); await show('Where it crosses a river, a bridge is laid plank by plank.', 14);
await fast(10); await show('Ten times as fast: every new place gets its road.', 3); await at(20, -50, 0.9); while ((await people()) < 200) await p.waitForTimeout(100); await p.waitForTimeout(3000);
await inside.evaluate(() => pave()); await fast(3); await at(-60, -150, 1.8); await show('Paving, shown three times as fast. Nobody can pave yet, so this is only the look.', 16);
await fast(10); await at(-130, 20, 0.9); while ((await people()) < 385) await p.waitForTimeout(100); await p.waitForTimeout(3000); await fast(1); await show('When a road is cut, it fades from the map.', 2.5); await inside.evaluate(() => cut()); await p.waitForTimeout(5500);
await at(0, -40, 0.42); await show('From far away the roads are thin lines.', 4);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${(until - from).toFixed(1)} seconds`);
