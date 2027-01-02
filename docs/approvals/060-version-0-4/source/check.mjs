// Checks the versions page with real clicks, under rules like the online page's: node docs/approvals/060-version-0-4/source/check.mjs
// With words, only the checks with those names: check.mjs files saves
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), folder = new URL('../../../versions/0.4/', import.meta.url), KIND = { html: 'text/html', jpg: 'image/jpeg', mp4: 'video/mp4' }, tmp = mkdtempSync(join(tmpdir(), 'check-'));
const RULES = "default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; frame-src 'self' blob: data:";
// The older clips are only on the online page.
const ONLINE = ['clip.mp4', 'v02-clip.mp4', 'v03-clip.mp4'];
const server = createServer((ask, answer) => { const path = new URL(ask.url, 'http://x').pathname.slice(1) || 'index.html'; try { const body = readFileSync(new URL(path, folder)); answer.writeHead(200, { 'content-type': KIND[path.split('.').at(-1)] ?? 'text/plain', 'content-security-policy': RULES }).end(body); } catch { answer.writeHead(404).end(); } }).listen(0);
await new Promise((ready) => server.on('listening', ready));
const home = `http://localhost:${server.address().port}/`, browser = await chromium.launch(); let checks = 0;
const ok = (value, what) => { assert.ok(value, what); checks++; }, same = (a, b, what) => { assert.equal(a, b, what); checks++; };
const open = async ({ viewport = { width: 1280, height: 720 }, colorScheme = 'light', before, at = '' } = {}) => {
  const c = await browser.newContext({ viewport, colorScheme, hasTouch: viewport.width < 500 }); await c.grantPermissions(['clipboard-read', 'clipboard-write']); if (before) await c.addInitScript(before);
  const p = await c.newPage(); p.setDefaultTimeout(40_000); p.faults = [];
  p.on('pageerror', (e) => p.faults.push(e.message)); p.on('console', (m) => { if (/Content Security|Refused/.test(m.text())) p.faults.push(m.text()); }); p.on('response', (r) => { if (r.status() === 404 && !ONLINE.some((name) => r.url().endsWith(`/${name}`)) && !r.url().endsWith('favicon.ico')) p.faults.push(`missing ${r.url()}`); });
  await p.goto(home + at); return p;
};
const done = async (p, word) => { assert.deepEqual(p.faults, []); checks++; await p.context().close(); console.log(word); };
const quick = async (g) => { await g.getByText('Quick start').click(); await g.locator('.top').waitFor(); }, saves = async (g) => { await g.locator('.toSaves').click(); await g.locator('.saves').waitFor(); };
const page = (name, viewport, colorScheme) => [name, async () => {
  const p = await open({ viewport, colorScheme }), g = p.frameLocator('.full iframe'), shut = () => p.locator('.full button').first().click();
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} scrolls sideways`);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth)); checks++;
  ok(await p.evaluate(async () => { const v = document.querySelector('video'); v.preload = 'auto'; v.load(); await new Promise((r) => (v.oncanplay = r)); return v.duration > 40; }), `${name} clip`);
  await p.locator('[data-open="v04.html"]').click(); await g.locator('.setup').waitFor(); await g.getByText('Continue', { exact: true }).click(); await g.getByText('Start the story').click(); await g.getByText('Skip story').click(); await g.locator('#nameText').fill('Stonemere'); await g.locator('.story .btn.main').click(); await g.locator('.top').waitFor();
  const words = await g.locator('body').innerText(); ok(/Version 0\.4/.test(words) && !/could not start|has stopped/.test(words), `${name} game`); await saves(g); ok(await g.locator('.saves').evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), `${name} saves fit`); await shut(); same(await p.locator('.full').count(), 0);
  await p.locator('[data-open="world.html"]').click(); await g.locator('canvas, svg').first().waitFor(); checks++; await shut();
  // Each old version from its own page, as its teammates knew it. Only one size opens their games too.
  for (const [n, file, label] of [[3, 'v03.html', '.setup'], [2, 'game.html', '.top'], [1, 'play.html', 'body']]) {
    await p.locator(`[data-open="version-0-${n}.html"]`).click(); await g.locator('h1').waitFor(); ok((await g.locator('h1').innerText()).includes(`0.${n}`) || (await g.locator('body').innerText()).includes(`0.${n}`), `${name} 0.${n}`);
    if (name === 'computer' && n > 1) { await g.locator(`[data-open="${file}"]`).first().click(); const old = g.frameLocator('.full iframe'); await old.locator(label).first().waitFor(); if (n === 2) ok(/Version 0\.2/.test(await old.locator('.top').innerText()), 'old label'); checks++; await g.locator('.full button').first().click(); }
    await shut();
  }
  await done(p, `${name}: every button, picture and clip works`);
}];
const all = [
  page('computer', { width: 1440, height: 860 }, 'light'), page('phone', { width: 390, height: 844 }, 'dark'), page('small window', { width: 1000, height: 700 }, 'dark'),
  ['saves', async () => {
    // Somebody who played 0.3 in this browser plays 0.4, guides, saves, closes the game with the bar and comes back.
    const p = await open(), g = p.frameLocator('.full iframe'), shut = () => p.locator('.full button').first().click();
    await p.locator('[data-open="version-0-3.html"]').click(); await g.locator('[data-open="v03.html"]').click(); const old = g.frameLocator('.full iframe'); await old.getByText('Continue', { exact: true }).click(); await old.getByText('Start the story').click(); await old.getByText('Skip story').waitFor(); await g.locator('.full button').first().click(); await shut();
    await p.locator('[data-open="v04.html"]').click(); await quick(g); const date = () => g.locator('.date').innerText(), day = async () => Number((await date()).match(/\d+$/)[0]); await g.locator('.clock .seg button').nth(2).click();
    await g.locator('#life-food').selectOption('0'); await g.getByText('Your people will try to keep food for 15 days.').waitFor(); checks++; await g.locator('#advisors .msg').first().waitFor(); checks++; await g.locator('body').press('F3'); await p.waitForTimeout(700); ok(/fps/.test(await g.locator('.frame-stats').innerText()), 'F3'); await g.locator('body').press('F3');
    await p.waitForTimeout(8000); const left = await day(); await shut(); await p.locator('[data-open="v04.html"]').click(); await g.locator('.back').waitFor(); await g.getByText('Go on', { exact: true }).click(); await g.locator('.top').waitFor(); const now = await day(); ok(now >= left - 6 && now <= left + 2, `left on ${left}, back on ${now}`); same(await g.locator('#life-food').inputValue(), '0');
    await saves(g); await g.locator('#saveName').fill('Mine'); await g.locator('.now .btn').click(); await g.locator('.list').getByText('Mine', { exact: true }).waitFor(); await p.reload(); await p.locator('[data-open="v04.html"]').click(); await g.locator('.back').waitFor(); await g.getByText(/Saved games/).first().click(); await g.getByLabel(/^Load Mine/).click(); await g.locator('.top').waitFor(); checks++;
    await done(p, `after 0.3, left on day ${left} and came back on day ${now}`);
  }],
  ['text', async () => {
    // The page gives no files: the recording comes as text, and the replay checker plays it.
    const p = await open({ before: () => { window.claude = { use: () => Promise.resolve(null) }; } }), g = p.frameLocator('.full iframe'); await p.locator('[data-open="v04.html"]').click(); await quick(g); await g.locator('.clock .seg button').nth(2).click(); await g.locator('#life-work').selectOption('2'); await p.waitForTimeout(9000);
    await saves(g); await g.getByText('Save a recording').click(); const box = g.locator('.copy-recording'); await box.waitFor(); await box.getByText('Copy the recording').click(); await box.getByText(/^Copied/).waitFor(); const text = await p.evaluate(() => navigator.clipboard.readText()); same(text, await box.locator('textarea').inputValue());
    for (let i = 0; i < 5; i++) await p.keyboard.press('Tab'); await p.keyboard.press('Escape'); await box.waitFor({ state: 'detached' }); same(await g.locator('.saves').count(), 1, 'Esc closes only the box');
    await g.locator('#saveName').fill('Mine'); await g.locator('.now .btn').click(); await g.getByLabel(/^Download Mine/).click(); await g.getByText('This page cannot give you files').waitFor(); checks++;
    const sent = join(tmp, 'sent.txt'), file = join(tmp, 'sent.alive-recording'); writeFileSync(sent, `Hi! It broke here:\r\n${text.replace(/(.{70})/g, '$1\r\n')}\r\nBye`); execFileSync('node', [fileURLToPath(new URL('recording.mjs', import.meta.url)), sent, file]);
    const says = execFileSync('npm', ['run', 'replay', '--', file], { cwd: fileURLToPath(new URL('../../../../game/', import.meta.url)), encoding: 'utf8' }); ok(/same as the game/.test(says), says); await done(p, `recording as text, ${text.length} letters: ${says.trim().split('\n').slice(-3).join(' ').replace(/\s+/g, ' ')}`);
  }],
  ['files', async () => {
    // The page gives files, is asked not to, never answers, or fails.
    const tell = (how) => `window.claude={use:()=>${how === 'silent' ? 'new Promise(()=>{})' : `Promise.resolve({save:async({filename,data})=>{window.top.GOT=[filename,data.size];${how === 'gives' ? '' : `throw Object.assign(new Error('x'),{code:'${how}'})`}}})`}}`;
    for (const [how, boxes] of [['gives', 0], ['declined', 0], ['failed', 1], ['silent', 1]]) {
      const p = await open({ before: tell(how) }), g = p.frameLocator('.full iframe'); await p.locator('[data-open="v04.html"]').click(); await quick(g); await p.waitForTimeout(1500); await saves(g); await g.getByText('Save a recording').click(); await p.waitForTimeout(3200);
      same(await g.locator('.copy-recording').count(), boxes, how); if (how !== 'silent') ok(/recording\.txt$/.test((await p.evaluate(() => GOT))[0]), how); await done(p, `files: ${how}`);
    }
  }],
];
const asked = process.argv.slice(2), jobs = all.filter(([name]) => !asked.length || asked.includes(name));
// Three at a time, as each draws a whole game.
await Promise.all([0, 1, 2].map(async () => { for (let job; (job = jobs.shift()); ) await job[1]().catch((e) => { process.exitCode = 1; console.log(`FAILED ${job[0]}: ${e.stack.split('\n').slice(0, 8).join('\n')}`); }); }));
await browser.close(); server.close(); console.log(`${checks} checks passed`);
