// Opens the report's play.html in a real, visible browser window with its own empty profile,
// presses "Measure speed" and prints the numbers. Writes result.json and
// window.jpg beside itself. Usage: node laptop-speed.mjs <path to browser>
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = readFileSync(join(here, '..', 'play.html'));
const server = createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(page); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const profile = mkdtempSync(join(here, 'profile-'));
const browser = spawn(process.argv[2], [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run',
  '--no-default-browser-check', '--start-maximized', ...process.argv.slice(3), url], { stdio: 'ignore' });
const out = { runs: [] };
try {
  let port;
  for (let i = 0; i < 60 && !port; i++) { await wait(500); try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  let target;
  for (let i = 0; i < 30 && !target; i++) { await wait(500); target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page' && t.url === url); }
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const open = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (open.has(d.id)) { open.get(d.id)(d); open.delete(d.id); } };
  const send = (method, params = {}) => new Promise((r) => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => { const d = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (d.result?.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails)); return d.result.result.value; };
  await send('Page.bringToFront'); await wait(4000);
  out.about = await run(`(async()=>{const g=document.createElement('canvas').getContext('webgl2');const x=g&&g.getExtension('WEBGL_debug_renderer_info');
    const hz=await new Promise(r=>{let n=0,s;const f=t=>{s??=t;if(t-s>=2000)r(Math.round(n/(t-s)*1000));else{n++;requestAnimationFrame(f)}};requestAnimationFrame(f)});
    const b=navigator.getBattery?await navigator.getBattery():null;
    return {browser:navigator.userAgent,graphics:x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):'none',window:innerWidth+'x'+innerHeight,screen:screen.width+'x'+screen.height,scale:devicePixelRatio,emptyPageRate:hz,visible:document.visibilityState,pluggedIn:b&&b.charging,battery:b&&b.level}})()`);
  for (let n = 0; n < 3; n++) {
    await run(`document.getElementById('measure').click()`);
    let text = '';
    for (let i = 0; i < 120 && !text.startsWith('Large world,'); i++) { await wait(500); text = await run(`document.getElementById('count').textContent`); }
    out.runs.push({ text, visible: await run('document.visibilityState'), focus: await run('document.hasFocus()') });
    if (n === 0) { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); writeFileSync(join(here, 'window.jpg'), Buffer.from(s.result.data, 'base64')); }
  }
  await send('Browser.close');
} catch (e) { out.error = String(e); browser.kill(); }
await wait(2000); server.close(); try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch (e) { out.profileLeft = String(e); }
writeFileSync(join(here, 'result.json'), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1)); process.exit(0);
