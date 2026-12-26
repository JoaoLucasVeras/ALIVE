// Compares the bar with mockup 0.1, pixel by pixel: node docs/approvals/039-top-bar/source/compare.mjs
// Both get the same words, numbers and a plain background, so only the look is left to differ.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch();
const mockupUrl = new URL('../../../mockups/ALIVE-mockup-0.1.html', import.meta.url).href, playUrl = new URL('../play.html', import.meta.url).href;
const plain = '#map,canvas{visibility:hidden!important}body,html,#game{background:#8a8a8a!important}.panel:not(.top){visibility:hidden!important}.res{-webkit-mask-image:none!important;mask-image:none!important}';
const diff = (p, a, b) => p.evaluate(async ([a, b]) => {
  const read = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; };
  const [x, y] = [await read(a), await read(b)]; let any = 0, clear = 0; for (let i = 0; i < x.length; i += 4) { const d = Math.max(...[0, 1, 2].map((k) => Math.abs(x[i + k] - y[i + k]))); if (d > 0) any++; if (d > 40) clear++; } return { any, clear, of: x.length / 4 };
}, [a.toString('base64'), b.toString('base64')]);

await Promise.all(['light', 'dark'].flatMap((colorScheme) => [['later', 1920], ['sample', 1280]].map(async ([kind, width]) => {
  const at = { viewport: { width, height: 800 }, colorScheme, reducedMotion: 'reduce' }, [m, g] = await Promise.all([browser.newPage(at), browser.newPage(at)]);
  await m.goto(mockupUrl); 
  if (kind === 'later') await m.locator('#toMid').click(); else { await m.getByText('Skip story').click(); await m.waitForFunction(() => { if (!document.getElementById('resEarly').hidden) return true; [...document.querySelectorAll('.story button:not(#toMid)')].filter((e) => e.offsetParent && /begin|continue|first order/i.test(e.textContent)).at(-1)?.click(); }, undefined, { polling: 300, timeout: 25_000 }); }
  await g.goto(playUrl); await g.evaluate(() => { document.querySelector('form').style.display = 'none'; }); await g.selectOption('#what', kind, { force: true }).catch(() => {}); await g.evaluate((k) => { const s = document.getElementById('what'); s.value = k; s.onchange(); }, kind);
  await g.waitForTimeout(500); const game = g.frameLocator('#frame'); await game.locator('.top').waitFor({ timeout: 60_000 }); if (kind === 'later') await game.locator('.top .low').waitFor({ state: 'attached', timeout: 25_000 }); await game.getByLabel('Pause').click(); await m.evaluate(() => document.getElementById('sp0').click()); await g.waitForTimeout(400);
  const frame = g.frames().find((f) => f !== g.mainFrame());
  const words = await frame.evaluate((later) => { if (later) document.querySelector('.top .res > div').remove(); return { name: document.querySelector('.civ span').textContent, date: document.querySelector('.date').textContent, boxes: [...document.querySelectorAll('.top .res > div')].map((e) => e.textContent) }; }, kind === 'later');
  await m.evaluate(({ name, date, boxes }) => { document.querySelector('.civ span').textContent = name; document.getElementById('date').textContent = date; const num = (i) => /[\d,]+/.exec(boxes[i])[0];
    if (!document.getElementById('resMid').hidden) { const d = [...document.querySelectorAll('#resMid > div')], tools = /Tools (\d+?)(\d+ days?|none left)$/; document.getElementById('topFood').textContent = num(0); d[1].lastChild.data = `Wood ${num(1)}`; d[2].lastChild.data = `Stone ${num(2)}`; const small = d[5].querySelector('small'), left = boxes[5]; for (let cut = 1; cut < 3; cut++) { const amount = left.slice(6, 6 + cut), days = left.slice(6 + cut); if (Math.ceil(parseInt(days, 10) * 1.2) === Number(amount)) { d[5].childNodes[1].data = `Tools ${amount} `; small.textContent = days; } } document.getElementById('topWheel').textContent = /\d+%/.exec(boxes[6])[0]; }
    else document.querySelectorAll('#resEarly > div').forEach((e, i) => { const n = num(i); if (i === 1) e.querySelector('span').textContent = `Food ${n}`; else e.lastChild.data = e.lastChild.data.replace(/\d+/, n); }); }, words);
  for (const p of [m, frame]) await p.evaluate((css) => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }, plain); await m.mouse.move(600, 700); await g.mouse.move(600, 700); await m.waitForTimeout(500);
  await m.evaluate(() => { document.querySelector('.game.opening, .opening')?.classList.remove('opening'); document.querySelectorAll('.top, .top *').forEach((e) => e.classList.remove('unseen', 'spot', 'arrive')); document.querySelector('.top').style.cssText = 'display:flex!important;visibility:visible!important;opacity:1!important'; }); await m.waitForTimeout(300);
  const clip = { x: 0, y: 0, width, height: 72 }, [a, b] = [await m.screenshot({ clip }), await g.screenshot({ clip })];
  if (process.argv[2]) { const { writeFileSync } = await import('node:fs'); writeFileSync(`${process.argv[2]}/${kind}-${colorScheme}-mockup.png`, a); writeFileSync(`${process.argv[2]}/${kind}-${colorScheme}-game.png`, b); }
  console.log(kind, colorScheme, width, JSON.stringify(await diff(m, a, b)));
})));
await browser.close();
