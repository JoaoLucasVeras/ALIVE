// Tries the page in a browser, then takes the report's pictures: node docs/approvals/053-roads/source/look.mjs
// Only some of the pictures: … look.mjs dark,phone
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), url = new URL('../play.html', import.meta.url).href, out = fileURLToPath(new URL('..', import.meta.url)), browser = await chromium.launch();
const open = async ({ width = 1280, height = 800, dark = false, scale = 1 } = {}) => {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: dark ? 'dark' : 'light' }); p.setDefaultTimeout(60_000);
  p.faults = []; p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.faults.push(m.text())); await p.goto(url);
  p.game = p.frameLocator('#frame'); await p.game.locator('.top').waitFor(); p.inside = () => p.frames().find((f) => f !== p.mainFrame());
  p.people = () => p.game.locator('.top').innerText().then((t) => Number(t.match(/People\s+(\d+)/)?.[1]));
  p.fast = (n) => p.evaluate((n) => set(n), n); p.still = () => p.game.locator('.top').getByRole('button').first().click(); p.run = () => p.game.locator('.top').getByRole('button').nth(1).click();
  /** Looks at a point of the map, measured from the first camp. */
  p.at = async (x, y, zoom) => { await p.inside().evaluate(([x, y, z]) => { globalThis.HOME ??= { x: CAMERA.x, y: CAMERA.y }; CAMERA.zoomTo(z); CAMERA.lookAt(HOME.x + x, HOME.y + y); }, [x, y, zoom]); await p.waitForTimeout(500); };
  p.atWork = () => p.inside().waitForFunction(() => globalThis.FRONT && performance.now() - FRONT.when < 300);
  p.grow = async (people) => { await p.fast(50); while ((await p.people()) < people) await p.waitForTimeout(100); };
  return p;
};
const only = process.argv[2]?.split(',');
if (!only) {
  const p = await open(), first = await p.people(); await p.at(0, -60, 0.9); await p.fast(10); await p.atWork(); assert.ok((await p.people()) > first); await p.grow(200); await p.fast(10); await p.waitForTimeout(2000);
  await p.click('#pave'); await p.inside().waitForFunction(() => globalThis.FRONT?.cut); await p.click('#cut'); await p.click('#light'); assert.equal(await p.getAttribute('#light', 'aria-pressed'), 'true');
  await p.click('#again'); await p.waitForTimeout(500); await p.game.locator('.top').waitFor(); assert.ok((await p.people()) < 20); assert.deepEqual(p.faults, []); await p.close(); console.log('buttons work');
  await Promise.all([[320, 640], [390, 844], [768, 1024], [1920, 1080]].map(async ([width, height]) => { const q = await open({ width, height }); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)); assert.deepEqual(q.faults, []); await q.close(); })); console.log('five sizes without faults');
}
const shot = async (name, options, acts) => { if (only && !only.includes(name)) return; const p = await open({ scale: 2, ...options }); await p.addStyleTag({ content: 'form{display:none!important}' }); await acts(p); await p.mouse.move(p.viewportSize().width / 2, 12); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 }); assert.deepEqual(p.faults, []); await p.close(); console.log(name); };
/** Waits until people lay the first road, and then until this part of it is laid. */
const working = (part, zoom = 1.8) => async (p) => {
  await p.at(0, -60, 0.9); await p.fast(10); let f;
  do { await p.atWork(); await p.inside().waitForFunction((n) => FRONT.done > n && FRONT.done < n + 0.2, part); await p.still(); await p.waitForTimeout(300); f = await p.inside().evaluate(() => ({ x: FRONT.x - HOME.x, y: FRONT.y - HOME.y, done: FRONT.done })); if (f.done < part || f.done > part + 0.35) { f = undefined; await p.run(); } } while (!f);
  await p.at(f.x, f.y + 20, zoom);
};
/** Lets places grow, and paves the roads they have by then. */
const paved = (x, y, zoom) => async (p) => { await p.at(x, y, zoom); await p.grow(130); await p.inside().evaluate(() => pave()); while ((await p.people()) < 380) await p.waitForTimeout(100); await p.fast(10); await p.waitForTimeout(5000); await p.still(); };
await Promise.all([shot('laying', {}, working(0.45)), shot('dark', { dark: true }, working(0.6))]);
await Promise.all([shot('roads', {}, paved(20, -50, 0.9)), shot('far', {}, paved(0, -40, 0.42))]);
await Promise.all([shot('close', {}, paved(-60, -150, 1.8)), shot('phone', { width: 390, height: 844 }, paved(-60, -110, 0.9))]);
await browser.close();
