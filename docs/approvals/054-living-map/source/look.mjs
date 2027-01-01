// Tries the page in a browser, then takes the report's pictures: node docs/approvals/054-living-map/source/look.mjs
// Only some of the pictures: … look.mjs dark,phone, or only the tries: … look.mjs check
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1, calm = false } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: calm ? 'reduce' : 'no-preference', colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(60_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url);
  p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); p.inside = () => p.frames().find((f) => f !== p.mainFrame());
  p.people = () => p.game.locator('.top').innerText().then((t) => Number(t.match(/People\s+(\d+)/)?.[1]));
  p.fast = (n) => p.evaluate((n) => set(n), n); p.still = () => p.game.locator('.top').getByRole('button').first().click(); p.run = () => p.game.locator('.top').getByRole('button').nth(1).click();
  /** Looks at a point of the map, measured from the first camp. */
  p.at = async (x, y, zoom) => { await p.inside().evaluate(([x, y, z]) => { globalThis.HOME ??= { x: CAMERA.x, y: CAMERA.y }; CAMERA.zoomTo(z); CAMERA.lookAt(HOME.x + x, HOME.y + y); }, [x, y, zoom]); await p.waitForTimeout(500); };
  p.date = (text) => p.inside().waitForFunction((t) => { const day = (s) => { const [, y, n, d] = s.match(/Year (\d+) · (\w+) · day (\d+)/) ?? [0, 0, '', 0]; return y * 60 + ['Spring', 'Summer', 'Autumn', 'Winter'].indexOf(n) * 15 + Number(d); }; return day(document.querySelector('.top').innerText) >= day(t); }, text, { timeout: 90_000 });
  p.grow = async (people) => { await p.fast(50); while ((await p.people()) < people) await p.waitForTimeout(100); };
  return p;
};
const only = process.argv[2]?.split(',');
if (!only || only.includes('check')) {
  const p = await open(), first = await p.people(); await p.click('[data-fast="10"]'); await p.date('Year 1 · Winter · day 1'); assert.ok((await p.people()) > first + 30); await p.click('#wheel'); await p.waitForTimeout(1500);
  await p.click('#again'); await p.waitForTimeout(500); await p.game.locator('.top').waitFor(); assert.ok((await p.people()) < 20); assert.deepEqual(p.faults, []); await p.close(); console.log('buttons work');
  const c = await open({ calm: true }); await c.fast(10); await c.date('Year 1 · Winter · day 1'); assert.deepEqual(c.faults, []); await c.close(); console.log('works for somebody who wants no movement');
  await Promise.all([[320, 640], [390, 844], [768, 1024], [1920, 1080]].map(async ([width, height]) => { const q = await open({ width, height }); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(q.faults, []); await q.close(); })); console.log('five sizes without faults');
}
const shot = async (name, options, acts) => { if (only && !only.includes(name)) return; const p = await open({ scale: 1.5, ...options }); await p.addStyleTag({ content: 'form{display:none!important}' }); await acts(p); await p.mouse.move(p.viewportSize().width / 2, 12); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); assert.deepEqual(p.faults, []); await p.close(); console.log(name); };
/** Lets time run until this date, then looks at a place. */
const when = (date, x, y, zoom, wheel) => async (p) => { if (wheel) await p.inside().evaluate(() => globalThis.wheel()); await p.at(0, 0, 0.5); await p.fast(10); await p.date(date); await p.fast(1); await p.at(x, y, zoom); await p.waitForTimeout(7000); await p.still(); };
await Promise.all([shot('camp', {}, when('Year 1 · Spring · day 8', 0, 0, 2.3)), shot('winter', {}, when('Year 1 · Winter · day 4', 0, 0, 1.9))]);
await Promise.all([shot('carts', {}, when('Year 2 · Summer · day 4', 20, -50, 1, true)), shot('dark', { dark: true }, when('Year 2 · Spring · day 4', 0, 0, 1.9)), shot('phone', { width: 390, height: 844 }, when('Year 2 · Spring · day 4', 0, 40, 1.45))]);
await browser.close();
