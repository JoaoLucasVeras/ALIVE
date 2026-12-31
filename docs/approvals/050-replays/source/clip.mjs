// Films the page with captions: node docs/approvals/050-replays/source/clip.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'clip-'));
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1280, height: 960 } });
await p.goto(new URL('../play.html', import.meta.url).href); await p.waitForSelector('#run:enabled'); await p.evaluate(() => { document.getElementById('cap').hidden = false; });
const list = []; let total = 0;
const say = (text) => p.evaluate((t) => { document.getElementById('cap').textContent = t; document.activeElement.blur(); }, text);
const show = async (text, seconds) => { await say(text); const path = join(dir, `${list.length}.jpg`); await p.screenshot({ path, type: 'jpeg', quality: 90 }); list.push(`file '${path}'\nduration ${seconds}`); total += seconds; };
/** Films what happens on the page for as long as `on` says, with the time between pictures as it was. */
const film = async (text, on) => { let from = performance.now(); do { await show(text, 0.1); const now = performance.now(), took = Math.max(0.05, (now - from) / 1000); from = now; list[list.length - 1] = list.at(-1).replace(/duration .*/, `duration ${took}`); total += took - 0.1; } while (await on()); };
const before = (tick) => () => p.evaluate((t) => globalThis.alive.tick() < t, tick), replaying = () => p.evaluate(() => globalThis.alive.state() === 'replaying');
const set = (area, level) => p.click(`[data-area=${area}][data-level=${level}]`), press = (what) => p.click(`[data-do=${what}]`);
await show('You play a short game. The game writes down every command.', 4);
await press('run'); await film('Three scouts look around the camp.', before(160));
await set('exploration', 'high'); await film('Exploration goes to High, so they walk further each day.', before(360));
await set('expansion', 'high'); await film('Expansion goes to High, and the people takes more land.', before(640));
await set('exploration', 'low'); await film('Exploration goes to Low. The scouts stop.', before(760));
await press('stop'); await film('The recording is played back. Only the start and three commands are in it.', replaying);
await show('Every day of the replay is the same as in the game.', 5); await p.screenshot({ path: file('../poster.jpg'), type: 'jpeg', quality: 85 });
await press('less'); await film('Now without the last command.', replaying); await show('It says from which day on the two differ.', 5);
await press('rule'); await film('Now one rule of the game is changed.', replaying); await show('It is noticed. GitHub checks this with every change to the game.', 5);
await press('older'); await show('A recording from an older version is refused, with a plain message.', 5);
await browser.close();
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\n${list.at(-1).split('\n')[0]}\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=12', '-t', String(total), '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file('../clip.mp4')]);
console.log(`${list.length} pictures, ${total.toFixed(1)} seconds`);
