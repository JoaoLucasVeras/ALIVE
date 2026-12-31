// The page of report 050: play a short game, play its recording back, and try to break it. The game is in game.ts.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import { fnv1a64Bytes } from '../../../../game/packages/data/src/hash.ts';
import type { Terrain } from '../../../../game/packages/mapgen/src/index.ts';
import { mainTerrain } from '../../../../game/packages/mapgen/src/index.ts';
import type { FocusArea, FocusLevel, Recording, System, World } from '../../../../game/packages/sim/src/index.ts';
import { FOG, readRecording, RecordingError, Replay, replayDifference, TICKS_PER_DAY, writeRecording } from '../../../../game/packages/sim/src/index.ts';
import type { Clock } from '../../../../game/apps/client/src/session/pace.ts';
import { testThread } from '../../../../game/apps/client/src/session/test-thread.ts';
import { WorkerSession } from '../../../../game/apps/client/src/session/worker-session.ts';
import { ONE_RULE_CHANGED, RULES, start } from './game.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), dark = matchMedia('(prefers-color-scheme: dark)'), WIDE = Math.sqrt(3), MOST = 100;
const GROUND: Record<Terrain, readonly [string, string]> = {
  plains: ['#cfdfa6', '#74874f'], forest: ['#83b062', '#456534'], hills: ['#dccb98', '#8b7a52'], mountain: ['#958e82', '#aaa396'], desert: ['#f2dfa0', '#b39c60'],
  wetland: ['#8cc2a2', '#3f7a68'], tundra: ['#eef2ec', '#c3cdc6'], lake: ['#4f9bd0', '#5aa7dc'], sea: ['#a5cbe6', '#1f3d55'],
};
/** The game's own clock, five times as fast: a day takes 0.4 seconds. */
const FAST = 5, clock: Clock = { now: () => performance.now() * FAST, after(ms, call) { const timer = setTimeout(call, ms / FAST); return () => clearTimeout(timer); } };

let world: World, session: WorkerSession, file: Uint8Array | undefined, game: Recording | undefined, other: World | undefined, replay: Recording | undefined;
let shown: Uint8Array | undefined, state: 'playing' | 'replaying' | 'done' = 'playing', turn = 0;
const say = (text: string, tone = ''): void => { $('says').textContent = `${tone === 'bad' ? '▲ ' : ''}${text}`; $('says').className = tone; };
const dayOf = (tick: number): number => Math.floor(tick / TICKS_PER_DAY) + 1, up = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

async function begin(): Promise<void> {
  const box = $<HTMLInputElement>('seed'); if (!/^\d{1,9}$/.test(box.value) || !Number(box.value)) box.value = '48';
  const mine = ++turn; session?.close(); file = shown = undefined; game = replay = undefined; other = undefined; state = 'playing';
  const thread = testThread({ data, clock, systems: RULES, start: (settings, design) => (world = start(settings, design)) });
  const made = await WorkerSession.start({ seed: Number(box.value), civilisations: 1, size: 'small' }, { thread, speed: 0 });
  if (mine !== turn) return made.close();
  session = made; let last = 0;
  session.subscribe(({ tick }) => { if (tick >= MOST * TICKS_PER_DAY && state === 'playing') return void stopAndReplay(); if (tick % 5 === 0 || tick === last) draw(); last = tick; });
  say('Press Play, then change Exploration or Expansion a few times.'); draw();
}
const running = (): boolean => session.getState().speed > 0;
const pause = (on: boolean): void => session.send({ type: 'SetSpeed', speed: on ? 0 : 1 });
async function stopAndReplay(): Promise<void> { state = 'replaying'; pause(true); file = await session.recording(); game = readRecording(file, data); await play(file); }

/** Plays a file on the second map, as the replay checker would, and compares it with your game. */
async function play(from: Uint8Array, systems: readonly System[] = RULES, what = ''): Promise<void> {
  const mine = ++turn; shown = from; replay = undefined; other = undefined; let recording: Recording;
  try { recording = readRecording(from, data); }
  catch (error) { if (!(error instanceof RecordingError)) throw error; state = 'done'; say(error.message, 'bad'); return draw(); }
  state = 'replaying'; say(`Playing the recording back${what && `, ${what}`} …`);
  const again = new Replay(recording, data, { systems, start }); other = again.world; let more = true;
  while (more) {
    for (let i = 0; i < TICKS_PER_DAY && more; i++) more = again.tick();
    replay = again.played(); if (!quick) { draw(); await new Promise((next) => setTimeout(next, 35)); } if (mine !== turn) return;
  }
  const problem = replayDifference(game!, replay!); state = 'done';
  if (problem) say(problem, 'bad'); else if (what) say(`Still the same: ${what}, but it made no difference in this game.`);
  else say(`The replay is the same as your game on every day.`, 'ok');
  draw();
}
const older = (): Uint8Array => {
  const [title, , ...rest] = new TextDecoder().decode(file!).split('\n'), text = rest.join('\n').replace(/"game":"[^"]*"/, '"game":"0.2.0"'), code = new TextEncoder();
  return code.encode(`${title}\n${fnv1a64Bytes(code.encode(text))}\n${text}`);
};
const damaged = (): Uint8Array => { const copy = file!.slice(), at = copy.length >> 1; copy[at] = copy[at]! ^ 1; return copy; };
const DO: Record<string, () => void> = {
  run: () => { pause(running()); say(running() ? 'Your game is being recorded.' : 'Paused.'); draw(); }, stop: () => void stopAndReplay(), new: () => void begin(),
  same: () => void play(file!), less: () => void play(writeRecording({ ...game!, commands: game!.commands.slice(0, -1) }, data), RULES, 'without your last command'),
  rule: () => void play(file!, ONE_RULE_CHANGED, 'with one rule changed'), older: () => void play(older()), damaged: () => void play(damaged()),
};

function drawMap(canvas: HTMLCanvasElement, w: World | undefined, beside?: World): void {
  const one = devicePixelRatio, mode = dark.matches ? 1 : 0; canvas.width = canvas.clientWidth * one; canvas.height = canvas.clientHeight * one; if (!w) return;
  const g = canvas.getContext('2d')!, { cols, rows } = w.size, r = Math.min((canvas.width - 4 * one) / ((cols + 0.5) * WIDE), (canvas.height - 4 * one) / (rows * 1.5 + 0.5));
  const left = (canvas.width - (cols + 0.5) * WIDE * r) / 2, top = (canvas.height - (rows * 1.5 + 0.5) * r) / 2;
  const at = ({ col, row }: { col: number; row: number }): [number, number] => [left + (col + 0.5 + (row & 1) / 2) * WIDE * r, top + (row * 1.5 + 1) * r];
  const hex = (x: number, y: number, size: number): void => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * 60 - 30) * (Math.PI / 180); g.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size); } g.closePath(); };
  for (const region of w.regions) {
    const [x, y] = at(region), fog = region.fog[0], not = beside && beside.regions[region.id]!, differs = not && ((not.fog[0] === FOG.unknown) !== (fog === FOG.unknown) || not.owner !== region.owner);
    if (fog === FOG.unknown) { g.fillStyle = mode ? '#2f3935' : '#d5dad6'; hex(x, y, r * 0.22); g.fill(); }
    else { g.globalAlpha = fog === FOG.seen ? 0.55 : 1; g.fillStyle = GROUND[mainTerrain(region)][mode]!; hex(x, y, r * 0.97); g.fill(); g.globalAlpha = 1; }
    if (region.owner === 0) { g.fillStyle = mode ? '#ff9b8f' : '#b3261e'; g.globalAlpha = 0.55; hex(x, y, r * 0.97); g.fill(); g.globalAlpha = 1; }
    if (differs) { g.strokeStyle = mode ? '#f0b95c' : '#8a5710'; g.lineWidth = 1.6 * one; hex(x, y, r * 0.72); g.stroke(); }
  }
  const dot = (id: number, size: number, colour: string): void => { const [x, y] = at(w.regions[id]!); g.beginPath(); g.arc(x, y, size, 0, 7); g.fillStyle = colour; g.fill(); g.strokeStyle = mode ? '#121815' : '#fff'; g.lineWidth = 1.5 * one; g.stroke(); };
  for (const { region } of w.movers) dot(region, Math.max(3.5 * one, r * 0.45), mode ? '#e4ece8' : '#1d2622');
  dot(w.starts[0]!, Math.max(5.5 * one, r * 0.7), mode ? '#ff9b8f' : '#b3261e');
}
const known = (w: World): number => w.regions.filter(({ fog }) => fog[0] !== FOG.unknown).length, held = (w: World): number => w.regions.filter(({ owner }) => owner === 0).length;
const about = (w: World): string => `Day ${dayOf(w.tick)} · ${known(w)} regions known · ${held(w)} held`;
let quick = false;
function draw(): void {
  drawMap($('mine'), world); drawMap($('theirs'), other, state === 'done' ? world : undefined);
  $('about').textContent = about(world); $('about2').textContent = other ? about(other) : ''; $('empty').hidden = !!other;
  $('empty').textContent = state === 'done' ? 'Not played' : 'The replay appears here';
  const { focus } = world.civilisations[0]!, playing = state === 'playing';
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-area]')) { b.setAttribute('aria-pressed', String(focus[b.dataset.area as FocusArea] === b.dataset.level)); b.disabled = !playing; }
  $('run').textContent = playing && running() ? 'Pause' : 'Play'; $<HTMLButtonElement>('run').disabled = !playing; $<HTMLButtonElement>('stop').disabled = !playing || world.tick === 0;
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-after]')) b.disabled = state !== 'done' || (b.dataset.do === 'less' && !game?.commands.length);
  $('commands').innerHTML = (game?.commands ?? said).map(({ tick, command }) => command.type === 'SetFocus' ? `<li><span>Day ${dayOf(tick)}, tick ${tick}</span>${up(command.area)} to ${up(command.level)}</li>` : '').join('') || '<li class="none">No commands yet</li>';
  $('days').innerHTML = (game?.days ?? []).map((code, i) => { const now = replay?.days[i]; return `<i class="${!now ? '' : now === code ? 'same' : 'not'}" title="Day ${i + 1}: ${!now ? 'not played back' : now === code ? 'the same' : 'different'}"></i>`; }).join('');
  $('ends').innerHTML = game ? `<div><dt>Your game</dt><dd>${game.final}</dd></div><div><dt>The replay</dt><dd class="${state !== 'done' || !replay ? '' : replay.final === game.final ? 'ok' : 'bad'}">${state === 'done' && replay ? replay.final : '…'}</dd></div>` : '<div><dt>After you stop, both results are compared here.</dt></div>';
  $('size').textContent = file ? `${file.length.toLocaleString('en')} bytes` : ''; $('text').textContent = shown ? new TextDecoder().decode(shown) : ''; $('file').hidden = !shown;
}
let said: { tick: number; command: { type: 'SetFocus'; area: FocusArea; level: FocusLevel } }[] = [];
document.addEventListener('click', ({ target }) => {
  const b = (target as Element).closest<HTMLElement>('button'); if (!b) return;
  if (b.dataset.do) { if (b.dataset.do === 'new') said = []; DO[b.dataset.do]!(); return; }
  const command = { type: 'SetFocus', area: b.dataset.area as FocusArea, level: b.dataset.level as FocusLevel } as const;
  said.push({ tick: world.tick, command }); session.send(command); draw();
});
addEventListener('resize', draw); dark.onchange = draw;
/** For the report's own checks and its clip. */
Object.assign(globalThis, { alive: { quick: (on = true) => { quick = on; }, state: () => state, file: () => file && [...file], game: () => game, replay: () => replay, tick: () => world.tick } });
void begin();
