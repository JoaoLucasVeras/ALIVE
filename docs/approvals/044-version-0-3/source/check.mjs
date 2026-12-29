// Checks the versions page with real clicks, under rules like the online page's: node docs/approvals/044-version-0-3/source/check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'), folder = new URL('../../../versions/0.3/', import.meta.url), KIND = { html: 'text/html', jpg: 'image/jpeg', mp4: 'video/mp4' };
const RULES = "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; frame-src 'self' blob: data:";
// The clips of 0.1 and 0.2 are only on the online page.
const ONLINE = ['clip.mp4', 'v02-clip.mp4'];
const server = createServer((ask, answer) => { const path = new URL(ask.url, 'http://x').pathname.slice(1) || 'index.html'; try { const body = readFileSync(new URL(path, folder)); answer.writeHead(200, { 'content-type': KIND[path.split('.').at(-1)] ?? 'text/plain', 'content-security-policy': RULES }).end(body); } catch { answer.writeHead(404).end(); } }).listen(0);
await new Promise((ready) => server.on('listening', ready));
const home = `http://localhost:${server.address().port}/`, browser = await chromium.launch(); let checks = 0;
const ok = (value, what) => { assert.ok(value, what); checks++; };
const open = async (viewport, colorScheme) => {
  const p = await (await browser.newContext({ viewport, colorScheme, hasTouch: viewport.width < 500 })).newPage(); p.setDefaultTimeout(40_000); p.faults = [];
  p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => { if (/Content Security|Refused/.test(m.text())) p.faults.push(m.text()); }); p.on('response', (r) => { if (r.status() === 404 && !ONLINE.some((name) => r.url().endsWith(`/${name}`)) && !r.url().endsWith('favicon.ico')) p.faults.push(`missing ${r.url()}`); });
  await p.goto(home); return p;
};
/** Plays into the game without the story, and gives what the panels say and where the camp's land is. */
const begin = async (p, g, world) => {
  await g.locator('#worldNumber').fill(world); await g.getByText('Continue', { exact: true }).click(); await g.getByText('Start the story').click(); await g.getByText('Skip story').click(); await g.locator('#nameText').fill('Stonemere'); await g.locator('.story .btn.main').click(); await g.locator('.top').waitFor(); await p.waitForTimeout(1500);
};
const land = async (p, g) => { await g.locator('.seg button').first().click(); const got = []; for (const [x, y] of [[640, 250], [780, 330], [780, 450], [640, 520], [520, 450]]) { await p.mouse.move(x, y); await p.waitForTimeout(450); got.push(await g.locator('body').innerText().then((t) => t.split('Close').at(-1).trim())); } return got.join(' / '); };
const everything = async (viewport, theme) => {
  const p = await open(viewport, theme), shut = () => p.locator('.full button').first().click(), tag = `${viewport.width} ${theme}`;
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} scrolls sideways`);
  await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth)); checks++;
  ok(await p.evaluate(async () => { const v = document.querySelector('video'); v.preload = 'auto'; v.load(); await new Promise((r) => (v.oncanplay = r)); return v.duration > 40; }), `${tag} clip`);
  await p.locator('[data-open="v03.html"]').click(); const g = p.frameLocator('.full iframe'); await g.locator('.setup').waitFor(); await begin(p, g, '482913');
  const words = await g.locator('body').innerText(); ok(/Version 0\.3/.test(words) && /People 10/.test(words) && !/could not start|has stopped/.test(words), `${tag} game`); await shut(); ok(!(await p.locator('.full').count()), `${tag} closes`);
  await p.locator('[data-open="world.html"]').click(); await g.locator('canvas, svg').first().waitFor(); checks++; await shut();
  await p.locator('[data-open="version-0-2.html"]').click(); await g.locator('[data-open="game.html"]').click(); const old = g.frameLocator('.full iframe'); await old.locator('.top').waitFor(); ok(/Version 0\.2/.test(await old.locator('.top').innerText()), `${tag} old game`); await g.locator('.full button').first().click(); await shut();
  await p.locator('[data-open="version-0-1.html"]').click(); await g.getByText('0.1').first().waitFor(); checks++; await shut();
  assert.deepEqual(p.faults, []); checks++; await p.close(); console.log(`${tag}: every button, picture and clip works`);
};
const same = async () => {
  // Two players with one world number, and one with another.
  const seen = []; for (const world of ['482913', '482913', '7']) { const p = await open({ width: 1280, height: 720 }, 'light'); await p.goto(`${home}v03.html`); await p.locator('.setup').waitFor(); await begin(p, p, world); seen.push(await land(p, p)); if (seen.length === 1) { await p.locator('.seg button').nth(2).click(); const day = () => p.locator('.date').innerText(), was = await day(); await p.waitForTimeout(3000); ok(was !== (await day()), 'days pass'); await p.keyboard.press('Escape'); await p.mouse.click(780, 330); await p.waitForTimeout(500); ok(/GROUND/i.test(await p.locator('#panels').innerText()), 'land panel'); await p.locator('.seg', { hasText: 'High' }).first().getByText('High').click(); await p.waitForTimeout(400); checks++; } assert.deepEqual(p.faults, []); await p.close(); }
  console.log(seen.map((s) => s.replace(/\n+/g, ', ').slice(0, 160))); ok(seen[0] === seen[1], 'same number, same land'); ok(seen[0] !== seen[2], 'another number, other land'); console.log('one world number gives the same land, another gives other land');
};
await Promise.all([everything({ width: 1440, height: 860 }, 'light'), everything({ width: 390, height: 844 }, 'dark'), same()]); await everything({ width: 1000, height: 700 }, 'dark');
await browser.close(); server.close(); console.log(`${checks} checks passed`);
