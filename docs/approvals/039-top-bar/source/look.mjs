// Tries the top bar in a browser: node docs/approvals/039-top-bar/source/look.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../play.html', import.meta.url).href, browser = await chromium.launch();
const open = async (kind, width = 1280, height = 800, more = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', ...more });
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.game = p.frameLocator('#frame');
  // Keeps the tick the screen was told, to compare the date with it.
  await p.addInitScript(() => { const Real = globalThis.Worker; if (globalThis.top === globalThis) return; globalThis.Worker = class extends Real { set onmessage(hear) { super.onmessage = hear && ((event) => { if (event.data.type === 'changed') globalThis.tick = event.data.changes.tick; hear(event); }); } }; });
  await p.goto(url); await p.selectOption('#what', kind); await p.waitForTimeout(300); await p.game.locator('.top').waitFor({ timeout: 60_000 }); await p.waitForTimeout(700); return p;
};
const inside = (p) => p.frames().find((f) => f !== p.mainFrame());
const read = (p) => inside(p).evaluate(() => {
  const bar = document.querySelector('.top').getBoundingClientRect(), kids = [...document.querySelector('.top .res').children], seen = (e) => getComputedStyle(e).visibility !== 'hidden', more = document.querySelector('.more');
  const shown = [...kids.filter(seen), ...(seen(more) ? [more] : []), ...document.querySelectorAll('.emblem,.civ b,.era,.date,.top .seg')].map((e) => e.getBoundingClientRect()), row = document.querySelector('.boxes').getBoundingClientRect();
  return { boxes: kids.length, shown: kids.filter(seen).map((e) => e.textContent), low: kids.filter((e) => e.classList.contains('low')).map((e) => [e.textContent, seen(e)]), more: seen(more) ? Number(more.textContent.slice(1)) : 0,
    outside: shown.filter((r) => r.left < bar.left || r.right > bar.right || r.top < bar.top || r.bottom > bar.bottom).length + kids.filter((e) => seen(e) && e.getBoundingClientRect().right > row.right + 0.5).length,
    overlaps: shown.filter((a, i) => shown.some((b, j) => j > i && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)).length, bottom: bar.bottom, sideways: document.documentElement.scrollWidth > innerWidth };
});

await Promise.all([
  (async () => { // Every width, with a warning showing.
    const p = await open('later', 1920); await p.game.locator('.res .low').first().waitFor({ state: 'attached', timeout: 20_000 }); await p.game.getByLabel('Pause').click(); let first; const seen = [];
    for (let w = 1920; w >= 320; w -= 20) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(60); const now = await read(p); first ??= now;
      assert.equal(now.shown.length + now.more, now.boxes, `${w}`); assert.equal(now.outside, 0, `${w} outside`); assert.equal(now.overlaps, 0, `${w} overlaps ${JSON.stringify(now)}`); assert.equal(now.sideways, false); assert.ok(now.low.length === 1 && now.low[0][1], `${w} warning`); seen.push([w, now.shown.length]); }
    assert.equal(first.more, 0); console.log('81 widths, 1920 to 320: whole boxes only, nothing outside or overlapping, warning always in sight.', seen.filter(([w]) => [1920, 1440, 1280, 1000, 860, 600, 400, 320].includes(w)).join(' | '));
    await inside(p).evaluate(() => { document.querySelector('.civ b').textContent = 'The Everlasting Confederation of Upper Ashvale'; }); for (const w of [320, 360, 390, 600, 861, 1000, 1280]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(60); const now = await read(p); assert.equal(now.outside + now.overlaps, 0, `long name ${w}`); assert.ok(now.bottom < 146, `long name ${w}: ${now.bottom}`); }
    console.log('a very long name is cut with dots at 7 widths'); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // The button with the rest, by mouse and by keyboard.
    const p = await open('later', 1000), rest = p.game.locator('.rest'), more = p.game.locator('.more'); await p.game.getByLabel('Pause').click(); const now = await read(p);
    await more.click(); assert.equal(await rest.locator('> div').count(), now.more); const all = [...now.shown, ...(await rest.locator('> div').allTextContents())]; assert.equal(new Set(all).size, now.boxes);
    const list = await rest.boundingBox(), bar = await p.game.locator('.top').boundingBox(); assert.ok(list.y > bar.y + bar.height);
    const top = await p.evaluate(([x, y]) => !!document.getElementById('frame').contentDocument.elementFromPoint(x, y)?.closest('.rest'), [list.x + list.width - 12, list.y - (await p.locator('#frame').boundingBox()).y + 20]); assert.ok(top, 'over the panels');
    await p.keyboard.press('Escape'); assert.equal(await rest.count(), 0); assert.equal(await inside(p).evaluate(() => document.activeElement.className.trim()), 'more');
    await p.keyboard.press('Enter'); assert.equal(await rest.count(), 1); await p.mouse.click(500, 600); assert.equal(await rest.count(), 0); assert.equal(await p.game.locator('#region').count() + await p.game.locator('#settlement').count(), 1);
    await more.click(); await p.setViewportSize({ width: 1900, height: 800 }); await p.waitForTimeout(200); assert.equal(await rest.count(), 0);
    // Esc closes the list first and keeps the land that is picked.
    await p.setViewportSize({ width: 1000, height: 800 }); await p.waitForTimeout(200); assert.equal(await p.game.locator('#region').count(), 1, 'the click picked land'); await more.click(); await p.keyboard.press('Escape'); assert.equal(await p.game.locator('#region').count(), 1); await p.keyboard.press('Escape'); assert.equal(await p.game.locator('#region').count(), 0);
    console.log('the list: opens, holds exactly the rest, closes with Esc, a click elsewhere or more room'); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // The real world: nothing made up, the date follows the ticks, the speeds work.
    const p = await open('world'); const now = await read(p); assert.deepEqual(now.shown, ['People 10']); assert.equal(now.more, 0); assert.equal(await p.game.locator('.era').innerText(), 'Stone era');
    const both = () => inside(p).evaluate(() => ({ tick: globalThis.tick ?? 0, date: document.querySelector('.date').textContent })), dateOf = (tick) => { const d = Math.floor(tick / 20); return `Year ${1 + Math.floor(d / 60)} · ${['Spring', 'Summer', 'Autumn', 'Winter'][Math.floor(d / 15) % 4]} · day ${1 + (d % 15)}`; };
    let right = 0; for (let i = 0; i < 60; i++) { await p.waitForTimeout(100); const { tick, date } = await both(); if (tick % 20 > 2) { assert.equal(date, dateOf(tick)); right++; } } assert.ok(right > 30);
    const pace = async () => { const a = await both(), t = Date.now(); await p.waitForTimeout(3000); return ((await both()).tick - a.tick) / ((Date.now() - t) / 1000); };
    await p.game.getByLabel('Double speed').click(); await p.waitForTimeout(200); const fast = await pace(); await p.game.getByLabel('Pause').click(); await p.waitForTimeout(200); const still = await pace(); await p.game.getByLabel('Normal speed').click(); await p.waitForTimeout(200); const usual = await pace();
    console.log(`the date was right ${right} times; ticks a second: paused ${still}, normal ${usual.toFixed(1)}, double ${fast.toFixed(1)}`); assert.equal(still, 0); assert.ok(Math.abs(usual - 10) < 1.5 && Math.abs(fast - 20) < 3); assert.deepEqual(p.faults, []); await p.close();
  })(),
  (async () => { // The sample camp: a warning that is really worked out, then gone again.
    const p = await open('sample', 390, 760); await p.game.getByRole('button', { name: 'Orders' }).click(); const work = p.game.locator('.lifeRow select').first(), bar = await p.game.locator('.top').boundingBox(), left = await p.game.locator('.left').boundingBox(); assert.ok(left.y > bar.y + bar.height, 'panel below the bar');
    const low = p.game.locator('.top .low'); assert.equal(await low.count(), 0); await work.selectOption('2'); await p.game.getByLabel('Double speed').click(); await low.first().waitFor({ state: 'attached', timeout: 20_000 }); const text = await low.innerText(); assert.match(text, /Food \d+\s*15 days/); await work.selectOption('0'); await p.waitForTimeout(300); assert.equal(await low.count(), 0);
    console.log(`the sample camp warned by itself: ${text.replace(/\s+/g, ' ')}`); assert.deepEqual(p.faults, []); await p.close();
  })(),
]);
await browser.close();
