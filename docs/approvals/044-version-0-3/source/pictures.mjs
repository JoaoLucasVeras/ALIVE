// Takes the page's own pictures from version 0.3: node docs/approvals/044-version-0-3/source/pictures.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), here = (path) => new URL(path, import.meta.url), size = { width: 1280, height: 720 };
const browser = await chromium.launch(), p = await (await browser.newContext({ viewport: size, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(50_000); p.on('pageerror', (e) => { throw e; });
const main = () => p.locator('.story .btn.main').click({ force: true });
const shot = (name) => p.screenshot({ path: fileURLToPath(here(`../../../versions/0.3/v03-${name}.jpg`)), type: 'jpeg', quality: 72 });
// This computer draws slowly, so the window is small while time passes.
const small = async (until) => { await p.setViewportSize({ width: 320, height: 240 }); await until(); await p.setViewportSize(size); await p.waitForTimeout(1500); };
await p.goto(here('../../../versions/0.3/v03.html').href); await p.locator('.setup').waitFor(); await p.locator('#worldNumber').fill('482913'); await p.waitForTimeout(1200); await shot('setup');
await p.getByText('Continue', { exact: true }).click(); await p.getByText('Start the story').click(); await small(() => p.locator('#nameText').waitFor()); await p.locator('#nameText').fill('Stonemere'); await shot('name');
await small(async () => { await main(); await p.locator('form.life').waitFor(); await p.waitForTimeout(2500); }); await shot('life');
await main(); await p.waitForTimeout(500); await small(async () => { await main(); await p.getByText('Start playing').waitFor(); await p.getByText('Start playing').click({ force: true }); await p.locator('.top').waitFor(); await p.waitForTimeout(3000); }); await p.getByText('Close', { exact: true }).click(); await p.waitForTimeout(2500); await p.mouse.move(600, 25); await p.waitForTimeout(600); await shot('game');
await browser.close(); console.log('pictures taken');
