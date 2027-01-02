// Films version 0.4 as it really runs, with time sped up between the scenes:
// node docs/approvals/060-version-0-4/source/build.mjs /tmp/film.html, then node docs/approvals/060-version-0-4/source/clip.mjs /tmp/film.html
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const dir = mkdtempSync(join(tmpdir(), 'clip-')), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), context = await browser.newContext({ viewport: size, recordVideo: { dir, size } }), opened = Date.now(), p = await context.newPage();
p.setDefaultTimeout(40_000); setTimeout(() => { console.error('took too long'); process.exit(1); }, 170_000).unref();
const pace = (fast) => p.evaluate((n) => WORLD.postMessage({ type: 'fast', fast: n }), fast), at = async (when) => { while (!when.test(await p.locator('.date').innerText())) await p.waitForTimeout(60); };
const show = async (text, seconds) => { await p.evaluate((t) => { let cap = document.getElementById('cap'); if (!cap) { cap = Object.assign(document.createElement('div'), { id: 'cap' }); cap.style.cssText = 'pointer-events:none;position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#12221c;color:#fff;font:600 18px/1.3 "Space Grotesk",sans-serif;padding:10px 18px;border-radius:12px;width:max-content;max-width:400px;text-align:center;z-index:99'; document.body.append(cap); } cap.style.display = t ? '' : 'none'; cap.textContent = t; }, text); await p.waitForTimeout(seconds * 1000); };
await p.goto(pathToFileURL(resolve(process.argv[2])).href); await p.locator('#worldNumber').fill('482913'); await p.getByText('Continue', { exact: true }).click(); await p.getByText('Start the story').click(); await p.getByText('Skip story').click(); await p.locator('#nameText').fill('Stonemere'); await p.locator('.story .btn.main').click(); await p.locator('.top').waitFor(); await p.waitForTimeout(1200);
const from = (Date.now() - opened) / 1000;
await show('Ten people and nothing in store. From here on they look after themselves.', 4.5);
await pace(5); await show('They gather food, make tools and build their first house. Sped up here.', 3.5); await at(/Autumn · day [2-9]/); await pace(1); await show('The Steward, bottom left, says what they do and why.', 4);
await pace(5); await show('', 0); await at(/Winter · day [5-9]/); await pace(1); await show('In winter little grows. They live on what is in store and go hunting.', 4.5);
await pace(6); await show('', 0); await at(/Year 2 · Spring · day [2-9]/); await pace(1); await show('You guide them. Here they are told to save food for winter.', 1.5); await p.locator('#life-food').scrollIntoViewIfNeeded(); await p.locator('#life-food').selectOption('0'); await show('The panel answers at once, and the habit changes over the next days.', 4.5);
await pace(16); await show('The years go by, sped up.', 3); await show('', 0); await at(/Year 6 · Spring · day \d/); await pace(1); await show('About five years later. Children were born, and each house was built by somebody.', 5);
await p.locator('.toSaves').click(); await show('Your game saves itself, and you can save it under a name. Found a bug? Send a recording.', 5);
const until = (Date.now() - opened) / 1000, video = p.video(); await context.close(); await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(until - from), '-i', await video.path(), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', fileURLToPath(new URL('../../../versions/0.4/v04-clip.mp4', import.meta.url))]);
console.log(`${(until - from).toFixed(1)} seconds`);
