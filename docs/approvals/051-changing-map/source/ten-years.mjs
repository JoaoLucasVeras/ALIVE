// Plays ten years at 2×, in real time, about ten minutes: node docs/approvals/051-changing-map/source/ten-years.mjs [years]
// The page and its game are the ones of the report. The camera zooms and moves all the time, as a player does.
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 960, height: 600 } }), years = Number(process.argv[2] ?? 10), faults = [];
p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
// Times every picture: how long the program works on it, and how long it is until the next one.
await p.addInitScript(() => { const real = requestAnimationFrame.bind(window), seen = (window.seen = { work: [], gaps: [], on: false }); let last = 0; window.requestAnimationFrame = (call) => real((t) => { const from = performance.now(); call(t); if (!seen.on) return; const took = performance.now() - from; if (t === last) { seen.work[seen.work.length - 1] += took; return; } seen.work.push(took); if (last) seen.gaps.push(t - last); last = t; }); });
await p.goto(new URL('../play.html', import.meta.url).href); const game = p.frameLocator('#frame'); await game.locator('.top').waitFor(); await p.click('[data-fast="1"]'); await p.click('#light'); await game.getByText('2×', { exact: true }).click(); await p.waitForTimeout(3000);
const inside = p.frames().find((f) => f !== p.mainFrame()), date = () => game.locator('.top').innerText().then((t) => t.match(/Year \d+[^\n]*/)?.[0]); await inside.evaluate(() => (seen.on = true));
const until = Date.now() + years * 60_000 + 2000; let turn = 0;
while (Date.now() < until) { await p.mouse.move(480, 380); await p.mouse.wheel(0, [180, 180, 180, -180, -180, -180][turn++ % 6]); if (turn % 5 === 0) { await p.mouse.down(); await p.mouse.move(480 + (turn % 2 ? 90 : -90), 340, { steps: 6 }); await p.mouse.up(); } await p.waitForTimeout(1500); }
const found = await inside.evaluate(() => { const sum = (list) => { const s = list.sort((a, b) => a - b), at = (k) => +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(1); return { half: at(0.5), '99%': at(0.99), '99.9%': at(0.999), most: at(1), over16: s.filter((n) => n > 16.7).length, over50: s.filter((n) => n > 50).length }; }; return { pictures: seen.work.length, work: sum(seen.work), gaps: sum(seen.gaps) }; });
console.log(JSON.stringify({ date: await date(), ...found, faults })); await browser.close();
