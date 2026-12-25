// Tries the game in a browser: node docs/approvals/036-nature/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, browser = await chromium.launch();
const open = async ({ width = 1100, height = 760, dark = false, before } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.route(/fonts\./, (r) => r.abort()); if (before) await p.addInitScript(before); await p.goto(url); p.game = p.frameLocator('#frame'); await p.game.locator('canvas').first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(900); return p;
};
const what = async (p, kind, number) => { await p.fill('#number', String(number)); await p.selectOption('#what', kind); await p.click('#open'); await p.waitForTimeout(300); await p.game.locator('canvas').first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(500); assert.ok(!(await p.game.locator('body').innerText()).includes('could not'), `${kind} ${number}`); };
const inside = (p) => p.frames().find((f) => f !== p.mainFrame());

await Promise.all([
  (async () => { // Many worlds, all their land, at every zoom.
    const p = await open(); let n = 0;
    for (const [kind, number] of [['medium', 1], ['medium', 2026], ['large', 7], ['islands', 12], ['islands', 999999999], ['cut', 5], ['world', 33], ['world', 7], ['sample', 7]]) {
      await what(p, kind, number); for (const key of ['-', '-', '-', '-', '-', '-', '+', '+', '+', '+', '+', '+', '+', '+', '+', '+']) { await inside(p).evaluate((k) => dispatchEvent(new KeyboardEvent('keydown', { key: k })), key); await p.waitForTimeout(40); } n++;
    }
    assert.deepEqual(p.faults, []); console.log(`${n} maps opened at every zoom, no faults`); await p.close();
  })(),
  (async () => { // Land that is discovered while the game runs. The page is told of two regions late.
    const before = () => { const Real = globalThis.Worker; if (globalThis.top === globalThis) return; globalThis.Worker = class extends Real { set onmessage(hear) { globalThis.hear = hear; super.onmessage = hear && ((event) => { const { data } = event; if (data.type === 'ready') { const late = data.view.regions.filter(Boolean).slice(-2); globalThis.late = () => globalThis.hear({ data: { type: 'changed', speed: 1, changes: { tick: data.view.tick + 1, regions: late } } }); const regions = data.view.regions.map((r) => (late.includes(r) ? null : r)); hear({ data: { ...data, view: { ...data.view, regions } } }); } else hear(event); }); } }; };
    const p = await open({ before }), shot = () => p.screenshot(), fog = async (png) => p.evaluate(async (src) => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); const d = c.getImageData(0, 0, i.width, i.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] === 0xe8 && d[k + 1] === 0xeb && d[k + 2] === 0xe8) n++; return n; }, png.toString('base64'));
    const [old, a] = [await fog(await shot()), await inside(p).evaluate(() => globalThis.late())]; void a; await p.waitForTimeout(500); const now = await fog(await shot());
    if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/late.png` });
    console.log(`fog on the screen before and after two regions were seen: ${old} and ${now} pixels`); assert.ok(old - now > 5000); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // Changing the theme while it runs, and sizes of screen.
    const p = await open(), first = await p.screenshot(); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(500); const dark = await p.screenshot(); await p.emulateMedia({ colorScheme: 'light' }); await p.waitForTimeout(500);
    assert.ok(!first.equals(dark)); const top = async (png) => p.evaluate(async (src) => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); const { data } = c.getImageData(i.width / 2 - 150, i.height / 2, 300, 100); let s = 0; for (const v of data) s += v; return s; }, png.toString('base64'));
    assert.equal(await top(first), await top(await p.screenshot())); console.log('dark theme and back gives the same picture');
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1920, 1080]]) { await p.setViewportSize({ width, height }); await p.waitForTimeout(150); for (const f of [p.mainFrame(), inside(p)]) assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); }
    assert.deepEqual(p.faults, []); await p.close();
  })(),
]);
const p = await open({ width: 700, height: 500 }); await p.click('#measure'); await p.waitForFunction(() => document.getElementById('count').textContent.startsWith('Large world,'), undefined, { timeout: 60_000 }); console.log(await p.innerText('#count')); await p.close();
await browser.close(); console.log('all checks passed');
