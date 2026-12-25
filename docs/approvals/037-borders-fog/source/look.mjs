// Tries the game in a browser: node docs/approvals/037-borders-fog/source/look.mjs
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
    for (const [kind, number] of [['peoples', 1], ['peoples', 2026], ['large', 7], ['islands', 12], ['islands', 999999999], ['fog', 5], ['world', 33], ['world', 7], ['sample', 7]]) {
      await what(p, kind, number); for (const key of ['-', '-', '-', '-', '-', '-', '+', '+', '+', '+', '+', '+', '+', '+', '+', '+']) { await inside(p).evaluate((k) => dispatchEvent(new KeyboardEvent('keydown', { key: k })), key); await p.waitForTimeout(40); } n++;
    }
    assert.deepEqual(p.faults, []); console.log(`${n} maps opened at every zoom, no faults`); await p.close();
  })(),
  (async () => { // Land that is discovered, and that changes hands, while the game runs. The page is told of it late.
    const before = () => { const Real = globalThis.Worker; if (globalThis.top === globalThis) return; globalThis.Worker = class extends Real { set onmessage(hear) { globalThis.hear = hear; super.onmessage = hear && ((event) => { const { data } = event; if (data.type === 'ready') { const known = data.view.regions.filter(Boolean), late = known.slice(-2), tell = (regions) => globalThis.hear({ data: { type: 'changed', speed: 1, changes: { tick: data.view.tick + 1, regions } } }); globalThis.late = () => tell(late); const [col, row] = [known.find((r) => r.now.owner === 0).land.col, known.find((r) => r.now.owner === 0).land.row]; globalThis.grow = () => tell(known.filter((r) => r.land.row === row && Math.abs(r.land.col - col) === 1).map((r) => ({ ...r, now: { ...r.now, owner: 0 } }))); const regions = data.view.regions.map((r) => (late.includes(r) ? null : r)); hear({ data: { ...data, view: { ...data.view, regions } } }); } else hear(event); }); } }; };
    const p = await open({ before }), count = async (at, [r, g, b]) => p.evaluate(async ([src, r, g, b]) => { const i = new Image(); i.src = src; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); const d = c.getImageData(0, 0, i.width, i.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - r) < 3 && Math.abs(d[k + 1] - g) < 3 && Math.abs(d[k + 2] - b) < 3) n++; return n; }, [at, r, g, b]);
    const large = async () => `data:image/png;base64,${(await p.screenshot()).toString('base64')}`, small = () => inside(p).evaluate(() => document.querySelector('.mini canvas').toDataURL()), FOG = [0xe8, 0xeb, 0xe8], FOG2 = [0xdf, 0xe3, 0xdf], GREEN = [0x1d, 0x9e, 0x75];
    const a = [await count(await large(), FOG), await count(await small(), FOG2)]; await inside(p).evaluate(() => globalThis.late()); await p.waitForTimeout(500); const b = [await count(await large(), FOG), await count(await small(), FOG2)];
    console.log(`two regions discovered: fog went from ${a[0]} to ${b[0]} pixels, on the small map from ${a[1]} to ${b[1]}`); assert.ok(a[0] - b[0] > 5000 && a[1] - b[1] >= 20);
    const line = await count(await large(), GREEN), dot = await small(); await inside(p).evaluate(() => globalThis.grow()); await p.waitForTimeout(500); const longer = await count(await large(), GREEN);
    if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/grown.png` });
    console.log(`two regions more for your people: the border went from ${line} to ${longer} pixels`); assert.ok(longer - line > 1500 && dot !== (await small())); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // The small map: the frame follows the view, and a click or a drag moves it there.
    const p = await open(); await what(p, 'peoples', 7); const map = p.game.locator('.mini canvas'), box = await map.boundingBox();
    const frame = () => inside(p).evaluate(() => { const c = document.querySelector('.mini canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let l = 1e9, t = 1e9, r = 0, b = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const k = (y * c.width + x) * 4; if (d[k] < 45 && d[k + 1] < 50 && d[k + 2] < 45) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } } return [(l + r) / 2 / c.width, (t + b) / 2 / c.height]; });
    for (const [x, y] of [[0.3, 0.4], [0.7, 0.6]]) { await map.click({ position: { x: box.width * x, y: box.height * y } }); await p.waitForTimeout(300); const [fx, fy] = await frame(); assert.ok(Math.hypot(fx - x, fy - y) < 0.012, `${[x, y, fx, fy]}`); }
    await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5); await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.3, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300); const [fx, fy] = await frame(); assert.ok(Math.hypot(fx - 0.4, fy - 0.3) < 0.012);
    console.log('the small map moves the view with a click and a drag'); assert.deepEqual(p.faults, []); await p.close();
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
