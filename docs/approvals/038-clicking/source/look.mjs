// Tries the game in a browser: node docs/approvals/038-clicking/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, browser = await chromium.launch();
const inside = (p) => p.frames().find((f) => f !== p.mainFrame());
const settle = (p) => p.waitForTimeout(500);
const what = async (p, kind, number = 7) => { await p.fill('#number', String(number)); await p.selectOption('#what', kind); await p.click('#open'); await p.waitForTimeout(300); await p.game.locator('.right').waitFor({ state: 'attached', timeout: 60_000 }); await p.waitForTimeout(900); };
const open = async (kind, number, { width = 1280, height = 860, spy = false, ...more } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', ...more });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); await p.route(/fonts\./, (r) => r.abort());
  // Keeps what the screen was told of the world, to compare the panel with it.
  if (spy) await p.addInitScript(() => { const Real = globalThis.Worker; if (globalThis.top === globalThis) return; globalThis.Worker = class extends Real { set onmessage(hear) { super.onmessage = hear && ((event) => { if (event.data.type === 'ready') globalThis.view = event.data.view; if (event.data.type === 'changed') for (const r of event.data.changes.regions ?? []) globalThis.view.regions[r.land.id] = r; hear(event); }); } }; });
  await p.goto(url); p.game = p.frameLocator('#frame'); await what(p, kind, number); return p;
};
const title = (p) => p.game.locator('.right .title b').innerText();
const lines = async (p, box) => (await p.game.locator(box).innerText()).split('\n').map((s) => s.trim()).filter(Boolean);
const middle = async (p) => { const box = await p.game.locator('#game').boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
const click = async (p, x, y) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150); };

await Promise.all([
  (async () => { // Every known region of three worlds: what the panel says is what the world holds.
    const NAMES = { plains: 'Plains', forest: 'Forest', hills: 'Hills', mountain: 'Mountains', desert: 'Desert', wetland: 'Wetland', tundra: 'Tundra', lake: 'Lake', sea: 'Sea' }; let checked = 0;
    const p = await open('world', 7, { spy: true, width: 1700, height: 1200 });
    for (const number of [7, 33, 2026]) { await what(p, 'world', number); const f = inside(p);
      const { regions, size, start } = await f.evaluate(() => ({ regions: view.regions.filter(Boolean), size: view.size, start: view.start }));
      const at = await middle(p), Z = 1.45, hx = (id) => ({ x: (97 / 2) * (2 * (id % size.cols) + (Math.floor(id / size.cols) & 1)), y: 84 * Math.floor(id / size.cols) }), home = hx(start);
      for (const { land, now } of regions) { if (land.id === start) continue;
        await p.keyboard.press('Escape'); await p.keyboard.press('Tab'); await p.waitForTimeout(60); await p.keyboard.press('Escape'); // Home again.
        const { x, y } = hx(land.id), px = at.x + (x - home.x) * Z, py = at.y + (y - home.y - 30) * Z; const top = await p.evaluate(([a, b]) => !!document.getElementById('frame').contentDocument.elementFromPoint(a, b)?.closest('#game'), [px, py - 57]); if (!top) continue;
        await click(p, px, py); const text = await lines(p, '#region'), all = text.join('|');
        const at0 = land.mix.map(({ terrain }) => NAMES[terrain]); assert.deepEqual(at0.every((n) => all.includes(`|${n}|`) || text[0] === n), true, all);
        assert.ok(all.includes(now.owner === null ? 'Nobody holds this land' : 'your land'), all);
        for (const d of now.deposits) assert.ok(text.includes(Math.floor(d.left / 1000).toLocaleString('en')), `${d.resource} ${all}`);
        const few = land.resources.length - now.deposits.length; if (few) assert.equal(all.match(/Never runs out: ([^|]*)/)[1].split(', ').length, few); assert.ok(all.includes('Nobody claims this land.')); checked++;
      } }
    console.log(`${checked} regions of 3 worlds: the panel says what the world holds`); assert.ok(checked >= 40); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // Pointing, clicking, dragging and closing.
    const p = await open('madeup', 7), { x, y } = await middle(p), hover = p.game.locator('.hover');
    await p.mouse.move(x, y); await settle(p); await hover.waitFor(); assert.ok((await hover.innerText()).includes('your land'));
    await p.mouse.move(x + 60, 60); await p.mouse.move(x + 60, 80); await settle(p); assert.equal(await hover.count(), 0); // On a panel there is no card.
    await click(p, x, y); assert.equal(await title(p), 'Ashvale'); await p.game.getByText('See the land here').click(); assert.equal(await p.game.locator('#region').count(), 1); await p.game.getByText('Back to Ashvale').click(); assert.equal(await p.game.locator('#settlement').count(), 1);
    await click(p, x + 210, y); await settle(p); const about = await lines(p, '#region'); assert.equal(await p.game.locator('#region').count(), 1);
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 90, y + 30, { steps: 5 }); await p.mouse.up(); assert.deepEqual(await lines(p, '#region'), about); // A drag does not pick.
    await p.game.getByLabel('Close', { exact: true }).click(); assert.equal(await p.game.locator('#region').count(), 0);
    console.log('card after a rest, none over panels; a click picks, a drag does not; both panels lead to each other; the cross closes'); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // Contested land, the fog, the edge of the world.
    const p = await open('madeup', 7), { x, y } = await middle(p); let shared = '', sea = '';
    for (const dx of [140, 280]) for (const dy of [-240, -120, 0, 120]) { await click(p, x + dx + (Math.round(dy / 120) & 1 ? 70 : 0) - 0, y + dy); await settle(p); if (await p.game.locator('#region').count()) { const text = (await lines(p, '#region')).join('|'); if (text.includes('Another people|15')) shared = text; } await p.keyboard.press('Escape'); await p.keyboard.press('Tab'); await settle(p); await p.keyboard.press('Escape'); }
    assert.ok(shared.includes('Ashvale|9'), shared); assert.ok(shared.includes('Held by another people'));
    for (const key of ['-', '-', '-']) await p.keyboard.press(key); await settle(p); await click(p, x + 20, y + 330); sea = (await lines(p, '#region')).join('|'); assert.equal(sea, 'Unknown land|×|Your people have never seen this land');
    console.log(`two claims on one region shown; fog says only: ${sea.split('|')[2]}`); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // The keyboard.
    const p = await open('madeup', 7), on = () => inside(p).evaluate(() => document.activeElement.tagName), seen = [];
    await inside(p).evaluate(() => focus()); for (let i = 0; i < 4; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(80); seen.push(await title(p)); } assert.deepEqual(seen, ['Ashvale', 'Reedbank', 'Stonehollow', 'Ashvale']); assert.equal(await on(), 'BODY');
    await p.game.getByLabel('Double speed').click(); await p.keyboard.press('Tab'); await p.waitForTimeout(80); assert.equal(await title(p), 'Reedbank');
    await p.keyboard.press('Shift+Tab'); assert.notEqual(await on(), 'BODY'); await p.keyboard.press('Tab'); assert.notEqual(await on(), 'BODY'); await p.waitForTimeout(80); assert.equal(await title(p), 'Reedbank'); // Inside the panels Tab goes from button to button.
    await p.keyboard.press('Escape'); await p.waitForTimeout(80); assert.equal(await title(p), 'Ashvale'); assert.equal(await on(), 'BODY');
    await what(p, 'sample'); await p.game.locator('#giveOrder').click(); await settle(p); assert.equal(await p.game.locator('.composer').count(), 1); await p.keyboard.press('Escape'); await settle(p); assert.equal(await p.game.locator('.composer').count(), 0); assert.equal(await p.game.locator('#settlement').count(), 1);
    console.log('Tab goes round the settlements, Shift and Tab reaches the panels, Esc clears, and the order box still closes with Esc'); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // Fingers on a phone, and sizes of screen.
    const p = await open('madeup', 7, { width: 390, height: 844, hasTouch: true, isMobile: true });
    await p.touchscreen.tap(300, 480); await settle(p); assert.equal(await p.game.locator('#region').isVisible(), true); assert.equal(await p.game.locator('.hover').count(), 0);
    await p.game.getByLabel('Close', { exact: true }).tap(); await p.waitForTimeout(100); assert.equal(await p.game.locator('.right').isVisible(), false);
    for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1920, 1080]]) { await p.setViewportSize({ width, height }); await p.waitForTimeout(150); for (const f of [p.mainFrame(), inside(p)]) assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}`); }
    console.log('a tap on a phone opens the panel, without a card; nothing runs off the page from 320 to 1920 wide'); assert.deepEqual(p.faults, []); await p.close();
  })(),
]);
await browser.close(); console.log('all checks passed');
