import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { type Frame, LEFT, type Look, Painter, TOP, WORLD_H, WORLD_W } from '../../011-larger-world/source/draw.ts';
import { CELLS, corner, idAt, R, WIDE } from '../../011-larger-world/source/land.ts';
import { contestFor, EXAMPLES, type Example, nextDay, outlook, refusalAt, type Sim, start } from './examples.ts';
import { type Choice, lived, type No, RULES, type State } from './model.ts';
import { keyOf, sceneAt, setFields } from './worlds.ts';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const painter = new Painter($<HTMLCanvasElement>('map'));
const { canvas } = painter;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 760px)');
const TIERS = ['Camp', 'Village', 'Town', 'City'];
const LAND: Record<string, string> = { plains: 'open plains', forest: 'forest', hills: 'hills', wetland: 'wetland', desert: 'desert', tundra: 'tundra' };
const WHY: Record<No, string> = {
  mountain: 'Mountains cannot be built on.', water: 'A place cannot spread over water.', far: `That is more than ${RULES.reach} regions from the centre.`,
  taken: 'Another place already stands there.', theirs: 'That land belongs to Korran.', contested: 'Korran claims it too.', free: 'Your people do not own that land yet. Borders grow with the place.',
};
const PARTS: Record<Choice['reasons'][number]['what'], string> = { ground: 'ground', touch: 'touches', water: 'water', step: 'distance', worked: 'fields or timber', order: 'your order' };

let sim: Sim = start(EXAMPLES[0]!);
let key = 0;
let before: number | undefined;
let grown = 1;
let running = false;
let famine = 0;
let clock = 0;
let time = 0;
let frozen = false;
let notes: string[] = [];
/** The striped region whose order card is open. */
let asked: number | undefined;
const cam: Look = { x: 0, y: 0, z: 1 };

const when = (): string => `Year ${Math.floor(sim.day / 60) + 1}`;
const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const sum = (c: Choice): string => `${c.reasons.map((r) => `${PARTS[r.what]} ${signed(r.points)}`).join(', ')}. Total ${c.points}.`;
const note = (text: string): void => { notes = [`<b>${when()}</b> ${text}`, ...notes].slice(0, 5); };

function look(): void {
  const { x, y } = CELLS[sim.example.centre]!;
  const wide = painter.width / (WIDE * 6.6), tall = painter.height / (R * 8.6);
  const z = Math.min(1.45, Math.max(0.61, Math.min(wide, tall)));
  cam.z = z;
  cam.x = Math.min(LEFT + WORLD_W - painter.width / 2 / z, Math.max(LEFT + painter.width / 2 / z, x));
  cam.y = Math.min(TOP + WORLD_H - painter.height / 2 / z, Math.max(TOP + painter.height / 2 / z, y));
}
function redraw(smoothly: boolean): void {
  setFields(sim.example.worked);
  const next = keyOf(sim);
  if (next !== key) {
    before = smoothly && key && !calm.matches ? key : undefined;
    grown = before === undefined ? 1 : 0;
    key = next;
  }
  sceneAt(key).world.towns[0]!.people = sim.place.people;
}
function choose(example: Example): void {
  sim = start(example);
  key = 0;
  running = false;
  famine = 0;
  asked = undefined;
  notes = [];
  note(`Ten people settle at ${example.name}.`);
  look();
  redraw(false);
  show();
}
function day(): void {
  const old = sim.place;
  const was = outlook(sim);
  const won = sim.won.length;
  sim = nextDay(sim, famine > 0);
  if (famine) { famine--; if (!famine) note(`Food is back. ${sim.place.people} people are left.`); }
  const { place } = sim;
  if (place.tier > old.tier) note(`${sim.example.name} is now a ${TIERS[place.tier]!.toLowerCase()}, with ${place.people} people.`);
  if (place.span.length > old.span.length) {
    const id = place.span[place.span.length - 1]!;
    const best = was.next.find((c) => c.id === id);
    note(`It spreads to ${LAND[CELLS[id]!.t]}: ${best ? sum(best) : ''}`);
    // The order is done once its region is covered, or nothing can be built there any more.
    if (place.order !== undefined && ['taken', 'theirs'].includes(refusalAt(sim, place.order) ?? '')) sim = { ...sim, place: { ...place, order: undefined } };
    if (place.order === id) sim = { ...sim, place: { ...place, order: undefined } };
  }
  if (sim.won.length > won) note('The striped region is yours now. Your place spreads there when it needs the room.');
  const now = outlook(sim);
  if (now.crowded && !was.crowded) note(now.state === 'boxedIn' ? 'Full, and every region around it is closed. It grows half as fast.' : 'It has reached its largest size. It grows half as fast.');
  if (sim.place.people >= 900) running = false;
}

const STATE: Record<State, (s: Sim) => string> = {
  room: () => 'There is room for more people.',
  spreading: (s) => `Full. Homes go up in a new region, ready in ${RULES.days - s.place.building} days.`,
  needsTier: (s) => `Full. It needs to become a ${TIERS[s.place.tier + 1]!.toLowerCase()} before it can spread.`,
  boxedIn: () => 'Crowded: full, with nowhere to spread. It grows half as fast.',
  largest: () => 'Crowded: a city covers 7 regions at most. It grows half as fast.',
  emptier: (s) => `${s.place.span.length - lived(s.place)} of its regions stand empty. They fill again first.`,
};
function show(): void {
  const { place, example } = sim;
  const { state, crowded, next } = outlook(sim);
  document.querySelectorAll<HTMLElement>('[data-example]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.example === example.id)));
  $('about').textContent = example.about;
  $('name').textContent = example.name;
  $('tier').textContent = TIERS[place.tier]!;
  $('people').textContent = String(place.people);
  $('regions').textContent = `${place.span.length} of ${RULES.most[place.tier]}`;
  $('year').textContent = String(Math.floor(sim.day / 60) + 1);
  $('bar').style.width = `${Math.min(100, (place.people / (place.span.length * RULES.room)) * 100)}%`;
  $('room').textContent = `${place.people} people, room for ${place.span.length * RULES.room}`;
  $('state').textContent = famine ? 'Famine. People leave or die, and nothing is built.' : STATE[state](sim);
  $('state').className = famine || crowded ? 'bad' : '';
  $('play').textContent = running ? 'Pause' : sim.day ? 'Go on' : 'Let it grow';
  ($('play') as HTMLButtonElement).disabled = place.people >= 900;
  ($('famine') as HTMLButtonElement).disabled = famine > 0 || place.people < 20;
  $('best').textContent = place.tier === 0 ? 'A camp stays on one region.' : place.span.length >= RULES.most[3] ? 'Nowhere. A city covers 7 regions at most.' : next[0] ? `Next would be ${LAND[CELLS[next[0].id]!.t]}: ${sum(next[0])}` : 'No free region is left around it.';
  $('ways').hidden = asked === undefined;
  $('log').innerHTML = notes.map((n) => `<li>${n}</li>`).join('');
}

/** Marks on top of the picture: they explain the rule and are not part of the game's look. */
function marks(): void {
  const { c } = painter;
  const t = THEMES[currentThemeName()];
  const { place } = sim;
  const s = canvas.width / painter.width;
  c.setTransform(s, 0, 0, s, 0, 0);
  const hex = (id: number, size: number): void => {
    const { x, y } = CELLS[id]!;
    c.beginPath();
    for (let k = 0; k < 6; k++) c.lineTo(...painter.toScreen(...corner(x, y, k, size), cam));
    c.closePath();
  };
  place.span.slice(lived(place)).forEach((id) => {
    hex(id, R);
    c.globalAlpha = 0.62;
    c.fillStyle = t.fog;
    c.fill();
    c.globalAlpha = 1;
    tag(id, 'Empty', false);
  });
  if (place.tier > 0 && place.span.length < RULES.most[3]) outlook(sim).next.forEach((choice, k) => {
    if (k === 0) {
      hex(choice.id, R - 4);
      c.strokeStyle = t.accent;
      c.lineWidth = 3;
      c.setLineDash([8, 6]);
      c.stroke();
      c.setLineDash([]);
    }
    tag(choice.id, String(choice.points), k === 0);
  });
  if (place.order !== undefined) tag(place.order, 'Order', true, 26);
  if (asked !== undefined) tag(asked, 'Win this?', true);
  function tag(id: number, text: string, strong: boolean, dy = 0): void {
    // On a small screen the marks stand higher, clear of the place's name.
    const [x, y] = painter.toScreen(CELLS[id]!.x, CELLS[id]!.y - (cam.z < 0.8 ? 26 : 0), cam);
    c.font = '600 14px Inter, "Segoe UI", sans-serif';
    const w = Math.max(26, c.measureText(text).width + 14);
    c.beginPath();
    c.roundRect(x - w / 2, y - 13 + dy, w, 26, 13);
    c.fillStyle = strong ? t.accentInk : t.uiSolid;
    c.fill();
    c.strokeStyle = t.line;
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = strong ? t.uiSolid : t.ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x, y + 1 + dy);
    c.textBaseline = 'alphabetic';
  }
}

$('examples').innerHTML = EXAMPLES.map((e) => `<button type="button" data-example="${e.id}">${e.title}</button>`).join('');
$('examples').onclick = (e) => {
  const found = EXAMPLES.find((x) => x.id === (e.target as HTMLElement).dataset.example);
  if (found) choose(found);
};
$('play').onclick = () => { running = !running; show(); };
$('famine').onclick = () => {
  famine = 60;
  note('The food is gone for a whole year.');
  running = true;
  show();
};
$('ways').onclick = (e) => {
  const way = (e.target as HTMLElement).closest('button')?.dataset.way;
  if (asked === undefined || !way) return;
  if (way === 'claim' || way === 'influence') {
    sim = contestFor(sim, asked, way);
    note(way === 'claim' ? 'You order a border claim. Trust with Korran falls by 5.' : 'You order culture and trade near the striped region, to win it over time.');
  }
  asked = undefined;
  redraw(false);
  show();
  if (phone.matches) canvas.scrollIntoView();
};
$('again').onclick = () => choose(sim.example);
canvas.onclick = (e) => {
  const box = canvas.getBoundingClientRect();
  const x = (e.clientX - box.left - painter.width / 2) / cam.z + cam.x;
  const y = (e.clientY - box.top - painter.height / 2) / cam.z + cam.y;
  const guess = Math.round(y / (1.5 * R));
  const near = [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => idAt(Math.round(x / WIDE - 0.5 * ((guess + dr) & 1)) + dc, guess + dr))).filter((i) => i >= 0);
  const id = near.sort((a, b) => Math.hypot(CELLS[a]!.x - x, CELLS[a]!.y - y) - Math.hypot(CELLS[b]!.x - x, CELLS[b]!.y - y))[0];
  if (id === undefined || sim.place.span.includes(id)) return;
  const no = refusalAt(sim, id);
  asked = undefined;
  if (no === 'contested') {
    asked = id;
    running = false;
  } else if (no && no !== 'free' && no !== 'far') note(WHY[no]);
  else {
    const same = sim.place.order === id;
    sim = { ...sim, place: { ...sim.place, order: same ? undefined : id } };
    note(same ? 'You take the order back.' : `You order: spread this way.${no ? ` ${WHY[no]} It still sets the direction.` : ''}`);
  }
  show();
};

const frame = (seconds: number): Frame => ({ stage: key, before, grown, cam, time, seconds, lifted: true });
function paint(seconds: number): void {
  painter.draw(frame(seconds));
  marks();
}
/** Moves everything on by some seconds: 25 days a second, slower than that for each new region. */
function advance(seconds: number): void {
  if (!calm.matches) time += seconds;
  if (before !== undefined) { grown = Math.min(1, grown + seconds / 1.2); if (grown === 1) before = undefined; }
  if (!running) return;
  clock += seconds * 25;
  const days = Math.floor(clock);
  clock -= days;
  for (let k = 0; k < days && running; k++) day();
  if (days) { redraw(true); show(); }
}
let last = performance.now();
function tick(now: number): void {
  const seconds = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  requestAnimationFrame(tick);
  if (frozen) return;
  advance(seconds);
  paint(calm.matches ? 0 : seconds);
}
function resized(): void { painter.resize(); look(); if (frozen) paint(0); }
new ResizeObserver(resized).observe(canvas);
function applyTheme(): void { const name = currentThemeName(); shareWithStyles(THEMES[name]); painter.setTheme(name); if (frozen) paint(0); }
onThemeChange(applyTheme);
painter.resize();
applyTheme();
choose(EXAMPLES[0]!);
requestAnimationFrame(tick);

/** For the checks and the clip only: time moves when told to. */
Object.assign(window, {
  spread: {
    freeze: () => { frozen = true; },
    advance: (seconds: number) => { advance(seconds); paint(seconds); },
    days: (n: number) => { for (let k = 0; k < n; k++) day(); redraw(false); show(); paint(0); },
    press: (id: string) => $(id).click(),
    at: (id: number) => { const [x, y] = painter.toScreen(CELLS[id]!.x, CELLS[id]!.y, cam); return [x, y]; },
    get sim() { return sim; },
    outlook: () => outlook(sim),
    striped: () => sim.place.span.flatMap((i) => CELLS[i]!.nb).filter((i) => refusalAt(sim, i) === 'contested').sort((a, b) => a - b)[0],
  },
});
