// Takes the page's own pictures from version 0.4, and the report's picture of a recording as text, from the page for filming:
// node docs/approvals/060-version-0-4/source/pictures.mjs /tmp/film.html, and with the word copy after it only the last one
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), size = { width: 1280, height: 720 }, small = { width: 320, height: 240 };
const browser = await chromium.launch();
const file = (path) => fileURLToPath(new URL(path, import.meta.url));
// The games run at the same time. The window is small while time passes, as this computer draws slowly.
const game = async () => {
  const p = await (await browser.newContext({ viewport: size, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(60_000); p.on('pageerror', (e) => { throw e; });
  await p.goto(`${pathToFileURL(resolve(process.argv[2])).href}#guest`); await p.locator('#worldNumber').fill('482913'); await p.getByText('Continue', { exact: true }).click(); await p.getByText('Start the story').click(); await p.getByText('Skip story').click(); await p.locator('#nameText').fill('Stonemere'); await p.locator('.story .btn.main').click(); await p.locator('.top').waitFor(); await p.waitForTimeout(800);
  const pace = (fast) => p.evaluate((n) => WORLD.postMessage({ type: 'fast', fast: n }), fast);
  return { p, pace, shot: async (path) => { await p.waitForTimeout(1500); await p.screenshot({ path: file(path), type: 'jpeg', quality: 72 }); },
    until: async (when) => { await p.setViewportSize(small); await pace(16); while (!when.test(await p.locator('.date').textContent())) await p.waitForTimeout(40); await pace(1); await p.setViewportSize(size); } };
};
const only = process.argv[3];
await Promise.all([
  (!only || only === 'copy') && (async () => {
    const { p, shot } = await game(); await p.locator('.toSaves').click();
    await p.getByText('Save a recording').click(); await p.locator('.copy-recording').waitFor(); await shot('../copy.jpg');
  })(),
  !only && (async () => {
    const { p, until, shot } = await game(); await until(/Winter · day [6-9]/); await shot('../../../versions/0.4/v04-winter.jpg');
    await until(/Year 2 · Spring · day [3-9]/); await p.locator('#life-food').selectOption('0'); await p.locator('#life-food').scrollIntoViewIfNeeded(); await shot('../../../versions/0.4/v04-guidance.jpg');
  })(),
  !only && (async () => {
    const { p, until, shot } = await game(); await until(/Year 6 · Summer · day \d/); await shot('../../../versions/0.4/v04-game.jpg');
    await p.locator('.toSaves').click(); await p.locator('#saveName').fill('Fifty people'); await p.locator('.now .btn').click(); await p.locator('.list').getByText('Fifty people', { exact: true }).waitFor(); await shot('../../../versions/0.4/v04-saves.jpg');
  })(),
]);
await browser.close(); console.log('pictures taken');
