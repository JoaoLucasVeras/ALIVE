// Plays the page in a browser and takes the report's pictures: node docs/approvals/065-technology-tree/source/look.mjs [only these]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), only = process.argv[2], browser = await chromium.launch();
const SIZES = [['light', 1280, 800, 12], ['dark', 1920, 1080, 12], ['phone', 390, 844, 12], ['narrow', 320, 640, 12], ['tablet', 820, 1000, 6]];
for (const some of [SIZES.slice(0, 3), SIZES.slice(3)]) await Promise.all(some.filter(([name]) => !only || only.split(',').includes(name)).map(async ([name, width, height, world]) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: name === 'light' || name === 'phone' ? 2 : 1, colorScheme: name === 'dark' ? 'dark' : 'light' }), faults = []; p.setDefaultTimeout(60_000);
  p.on('pageerror', (e) => faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
  await p.goto(url); await p.evaluate((n) => begin(n), world); const game = p.frameLocator('#frame'), tree = game.locator('.tree'); await game.locator('.top').waitFor(); await p.waitForTimeout(900);
  const inside = p.frames().find((f) => f !== p.mainFrame()), text = (what) => game.locator(what).first().innerText(), shot = (view) => p.screenshot({ path: `${out}/${view}.jpg`, type: 'jpeg', quality: 82 });
  // The way in, from the first day on: the box of the top bar, or the button on a phone.
  const way = width > 860 ? game.locator('.toTree:not(.unseen)') : game.locator('.toggles .research');
  await way.click(); assert.match(await text('.tree'), /1 of 76 technologies/); await p.keyboard.press('Escape'); await inside.waitForFunction(() => !document.querySelector('.tree'));
  await p.waitForTimeout(100); assert.ok(await way.evaluate((b) => b === document.activeElement), 'the keyboard is back where it was');
  await p.evaluate(() => document.getElementById('skip').click()); await p.waitForFunction(() => document.getElementById('skip').disabled); await p.addStyleTag({ content: 'form{display:none!important}' }); await p.waitForTimeout(600);
  await way.click(); assert.match(await text('.tree'), /3 of 76 technologies/);
  // The game goes on behind it, and the tree follows.
  await p.evaluate(() => set(6)); const learning = tree.locator('.tech.learning small'); await learning.waitFor(); const then = await text('.tech.learning'); await inside.waitForFunction((was) => document.querySelector('.tech.learning')?.innerText !== was, then); await p.evaluate(() => set(1));
  const ask = async (id) => { await tree.locator(`[data-id=${id}]`).evaluate((b) => b.click()); await p.waitForTimeout(120); return text('.ask'); };
  const fits = async () => { const r = await inside.evaluate(() => { const s = document.querySelector('.tree').getBoundingClientRect(); return { page: document.documentElement.scrollWidth <= innerWidth, in: s.left >= 0 && s.right <= innerWidth && s.bottom <= innerHeight, out: [...document.querySelectorAll('.tree header *, .tree footer *, .ask *')].filter((e) => !e.closest('nav') && e.getBoundingClientRect().right > s.right + 1).length === 0, cut: [...document.querySelectorAll('.tech > b, .tech > small')].every((e) => e.scrollWidth <= e.clientWidth) }; }); assert.ok(Object.values(r).every(Boolean), `${name} ${JSON.stringify(r)}`); };
  await fits(); if (name !== 'narrow' && name !== 'tablet') await shot(`${name}-tree`);
  // The box says the same as the tree.
  const now = await inside.evaluate(() => document.querySelector('.tech.learning b')?.textContent); if (now && width > 860) assert.ok((await text('.toTree:not(.unseen)')).includes(now));
  if (now) { await tree.locator('.tech.learning').evaluate((b) => b.click()); await p.waitForTimeout(120); assert.match(await text('.ask'), /They are learning it now/); await fits(); if (name === 'phone') await shot('phone-card'); }
  if (world === 6) assert.match(await ask('fishing_nets'), /No, not where they live[\s\S]*none near their home/); else { assert.match(await ask('agriculture'), /wild grain/); if (name === 'light') await shot('light-card'); }
  assert.match(await ask('bronze_working'), /First they need charcoal burning and prospecting/); assert.match(await ask('horse_riders'), /You choose this one yourself/);
  await p.keyboard.press('Escape'); assert.equal(await game.locator('.ask').count(), 0); assert.equal(await tree.count(), 1);
  // A pull moves the tree and presses nothing. The wheel zooms.
  const land = () => tree.locator('.board').evaluate((e) => e.style.transform), was = await land(), b = await tree.locator('.stage').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + 150); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 - 90, b.y + 140, { steps: 4 }); await p.mouse.up(); const pulled = await land(); assert.notEqual(pulled, was); assert.equal(await game.locator('.ask').count(), 0); await p.mouse.wheel(0, -200); await p.waitForTimeout(80); assert.notEqual(await land(), pulled);
  if (name === 'light') { await tree.getByText('Whole tree').click(); await p.waitForTimeout(150); await shot('whole'); }
  // The priority is the game's own: the guidance panel shows the change as well.
  const seg = tree.locator('.priority .seg button'); await seg.nth(2).click(); await inside.waitForFunction(() => document.querySelectorAll('.tree .priority .seg button')[2].getAttribute('aria-pressed') === 'true'); assert.match(await inside.evaluate(() => [...document.querySelectorAll('#guidance [role=group]')].find((g) => /Technology/.test(g.getAttribute('aria-label') ?? '')).querySelector('[aria-pressed=true]').textContent), /High/);
  await tree.locator('header .close').click(); assert.equal(await tree.count(), 0);
  if (width > 860) { await way.click(); await way.click(); assert.equal(await tree.count(), 0, 'the box closes it again'); }
  assert.deepEqual(faults, []); await p.close(); console.log(name, 'good');
}));
await browser.close();
