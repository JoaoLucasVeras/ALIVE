// Films the setup screens for the report: node clip.mjs [film.mp4]
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? fileURLToPath(new URL('../clip.mp4', import.meta.url));
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => {
  let now = 0, due = []; performance.now = () => now; window.requestAnimationFrame = (f) => due.push(f);
  window.tick = () => { for (let i = 0; i < 2; i++) { now += 40; const run = due; due = []; run.forEach((f) => f(now)); } };
});
await page.goto(new URL('../play.html', import.meta.url).href); await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: '#cap{position:fixed;left:24px;bottom:24px;max-width:610px;z-index:99;background:#12221c;color:#fff;font:600 22px/1.3 "Space Grotesk",sans-serif;padding:12px 18px;border-radius:10px}#dot{position:fixed;z-index:99;width:26px;height:26px;margin:-13px;border-radius:50%;background:rgba(216,90,48,.45);border:2px solid #d85a30;pointer-events:none}*{caret-color:transparent!important;animation:none!important}' });
await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<div id="cap"></div><div id="dot" hidden></div>'); });
const film = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '12.5', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
let frames = 0;
const roll = async (seconds) => { for (let i = 0; i < seconds * 12.5; i++) { await page.evaluate(() => window.tick()); if (!film.stdin.write(await page.screenshot({ type: 'jpeg', quality: 88 }))) await once(film.stdin, 'drain'); frames++; } };
const say = (text) => page.evaluate((t) => { document.getElementById('cap').textContent = t; }, text);
const tap = async (selector, after = 1) => {
  await page.locator(selector).scrollIntoViewIfNeeded(); const box = await page.locator(selector).boundingBox();
  await page.evaluate(([x, y]) => { const d = document.getElementById('dot'); d.hidden = false; d.style.left = x + 'px'; d.style.top = y + 'px'; }, [box.x + box.width / 2, box.y + box.height / 2]);
  await roll(0.4); await page.click(selector); await roll(0.3); await page.evaluate(() => { document.getElementById('dot').hidden = true; }); await roll(after);
};
await page.evaluate(() => { for (let i = 0; i < 12; i++) window.tick(); });
await say('Before the story, you choose your world.'); await roll(2.5);
await say('A larger world brings more rivals.'); await tap('label:has([value=large])', 1.5); await tap('[data-key=rivals][data-by="-1"]', 0.8);
await say('Then you choose how the game is won.'); await tap('.story .main', 2.5);
await say('One tap sets every goal.'); await tap('label:has([value=short])', 1.4); await tap('label:has([value=long])', 1.4);
await say('Or change a single number.'); await tap('[data-key=people][data-by="-1"]', 0.8); await tap('[data-key=votes][data-by="-1"]', 1.4);
await say('Turn off a way you don’t want.'); await tap('.switch:has([name=way-conquest])', 1.8);
await say('And decide if rivals can win.'); await tap('.switch:has([name=rivalsWin])', 1.8);
await say('Then the story begins, from where they stand.'); await tap('.story .main', 5);
film.stdin.end(); await once(film, 'close'); await browser.close(); console.log(`${frames} frames, ${(frames / 12.5).toFixed(0)} seconds`);
