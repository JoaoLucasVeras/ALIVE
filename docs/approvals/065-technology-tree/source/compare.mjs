// Lays the game's own screens over the approved mockup, pixel by pixel: node docs/approvals/065-technology-tree/source/compare.mjs [folder for differences]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const at = (path) => new URL(path, import.meta.url), { chromium } = createRequire(import.meta.url)('playwright'), client = at('../../../../game/apps/client/src/');
const code = (await build({ entryPoints: [fileURLToPath(at('compare.ts'))], bundle: true, nodePaths: [fileURLToPath(at('../../../../game/node_modules'))], format: 'iife', target: 'es2022', write: false, jsx: 'automatic', jsxImportSource: 'preact' })).outputFiles[0].text;
const mockup = readFileSync(at('../mockup/tree.html'), 'utf8'), fonts = mockup.match(/@font-face\s*{[^}]*}/g).join('');
const css = ['style', 'panels/panels', 'panels/settlement', 'panels/guidance', 'panels/advisors', 'panels/new-game', 'panels/story', 'panels/saves', 'panels/tree'].map((name) => readFileSync(new URL(`${name}.css`, client), 'utf8')).join('');
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>${fonts}${css}</style></head><body><div id="panels"></div><script>${code.replaceAll('</script', '<\\/script')}</script></body></html>`;
/** On one plain ground, without what the map shows through. */
const plain = '.panel,.tree{background:var(--ui-solid)!important;backdrop-filter:none!important;box-shadow:none!important;border-radius:0!important}#map,body{background:var(--ui-solid)!important}.top,.tree,.board{will-change:transform!important}', browser = await chromium.launch();
const same = async (page, a, b) => page.evaluate(async (two) => { const [x, y] = await Promise.all(two.map(async (t) => { const i = new Image(); i.src = `data:image/png;base64,${t}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height); })); if (x.width !== y.width || x.height !== y.height) return `${x.width}x${x.height} against ${y.width}x${y.height}:`; let n = 0; for (let i = 0; i < x.data.length; i += 4) if ([0, 1, 2].some((k) => Math.abs(x.data[i + k] - y.data[i + k]) > 2)) n += 1; return n; }, [a, b].map((s) => s.toString('base64')));
/** Each day of the mockup, and what is pressed on it. */
const VIEWS = [['middle'], ['middle', 'basket_weaving'], ['middle', 'hunting_traps'], ['middle', 'agriculture'], ['start', 'fire_keeping'], ['dry', 'basket_weaving'], ['all'], ['all', 'charcoal_burning']];
let bad = 0;
await Promise.all([['light', 1280], ['dark', 1280], ['light', 390], ['light', 820]].map(async ([theme, width]) => {
  const options = { viewport: { width, height: 1000 }, colorScheme: theme, deviceScaleFactor: 1, reducedMotion: 'reduce' }, mock = await browser.newPage(options); await mock.goto(at('../mockup/tree.html').href);
  const inner = await mock.evaluate(() => { const { clientWidth: width, clientHeight: height } = document.getElementById('stage'); return { width, height }; }), real = await browser.newPage({ ...options, viewport: inner }), pages = [mock, real];
  await real.setContent(html); await real.addStyleTag({ content: plain }); await real.evaluate(() => document.fonts.ready);
  for (const [day, pressed] of VIEWS) {
    // The mockup's stage lies in the middle of a page, and letters are drawn a little differently on half points. So are words that the code puts together from pieces: `normalize` joins them on both sides.
    await mock.reload(); await mock.addStyleTag({ content: plain }); await mock.evaluate(() => document.fonts.ready);
    await mock.addStyleTag({ content: `#stage{position:fixed!important;inset:0 auto auto 0!important;margin:0!important;border:0!important;border-radius:0!important;width:${inner.width}px;height:${inner.height}px;z-index:9}` });
    await mock.evaluate((d) => document.querySelector(`[data-day=${d}]`).click(), day); await real.evaluate((d) => show(d), day);
    await Promise.all(pages.map(async (p) => { await p.waitForTimeout(250); if (pressed) await p.evaluate((id) => document.querySelector(`.tree [data-id=${id}]`).click(), pressed); await p.mouse.move(2, 2); await p.waitForTimeout(200); await p.evaluate(() => { document.activeElement?.blur(); document.body.normalize(); }); await p.waitForTimeout(100); }));
    for (const part of ['.tree', '.top']) {
      const [a, b] = await Promise.all(pages.map((p) => p.locator(part).first().screenshot())), diff = await same(mock, a, b), name = `${theme}${width}-${day}-${pressed ?? 'none'}${part}`;
      if (diff !== 0) bad += 1; console.log(name, diff, 'pixels differ');
      if (diff !== 0 && process.argv[2]) { writeFileSync(`${process.argv[2]}/${name}-a.png`, a); writeFileSync(`${process.argv[2]}/${name}-b.png`, b); }
      if (part === '.tree' && theme === 'light' && width === 1280 && pressed === 'basket_weaving' && day === 'middle') { writeFileSync('/tmp/screen-mockup.png', a); writeFileSync('/tmp/screen-game.png', b); }
    }
  }
}));
await browser.close(); console.log(bad ? `${bad} differ` : 'all the same');
