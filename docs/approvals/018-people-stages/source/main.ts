import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { LEFT, type Look, Painter, TOP, WORLD_H, WORLD_W } from '../../011-larger-world/source/draw.ts';
import { CELLS } from '../../011-larger-world/source/land.ts';
import { MAP, OURS } from './here.ts';
import { canChange, canStep, changeWay, countOf, floorOf, folkOf, loose, loseWar, type Need, nextDay, type People, RULES, type Stage, start, takeStep, tooSmall, total, type Way, WAYS, wayOf } from './model.ts';
import { keyOf, sceneAt } from './worlds.ts';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const painter = new Painter($<HTMLCanvasElement>('map'));
const { canvas } = painter;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const STAGES = ['Band', 'Tribe', 'Chiefdom', 'Kingdom', 'Empire'];
const RULED = ['The elders lead, by talking.', 'A council meets at the standing stones.', 'A chief leads, from a great hall.', 'A king or queen rules, by one law.', 'An emperor or empress rules, with a governor in each province.'];
const OPENS = ['', 'Opens a border: land around your places becomes yours.', 'Opens tribute: every place sends a tenth of its food to the seat, road or not.', 'Opens royal roads: a road to every place is built before other work.', 'Opens provinces, each led by a governor.'];
const ASK = ['', 'Become one tribe?', 'Choose a chief?', 'Crown a ruler?', 'Found an empire?'];
const WAY: Record<Way, [string, string]> = {
  war: ['War chief', 'Settlers leave a quarter sooner. Trust with every neighbour settles 10 lower.'],
  gift: ['Gift giver', 'Trust with every neighbour settles 10 higher. Your people use a tenth more food.'],
  crown: ['Strong crown', 'A fourth order at once. Places more than 8 regions away grow a quarter slower.'],
  council: ['Council of nobles', 'Holds 26 places well, not 20. New priorities take twice as long to show.'],
  capital: ['Rule from the capital', 'Orders are done a quarter sooner. Each province holds 8 places, not 10.'],
  governors: ['Free governors', 'Each province holds 12 places, not 10. High and Low count half as strongly there.'],
};
const NEED: Record<keyof Need, string> = { people: 'People', places: 'Places', villages: 'Villages', towns: 'Towns', seats: 'Province towns' };
const ERAS = [[1, 'Stone'], [2, 'Bronze'], [3, 'Medieval']] as const;
const number = (n: number): string => n.toLocaleString('en-US');

let sim: People = start();
let key = 0;
let before: number | undefined;
let grown = 1;
let running = false;
let famine = 0;
/** The player said not yet; the card stays closed until they open it. */
let later = false;
let clock = 0;
let time = 0;
let frozen = false;
let notes: string[] = [];
const cam: Look = { x: 0, y: 0, z: 1 };
let aim: Look = { ...cam };

const note = (text: string): void => { notes = [`<b>Year ${Math.floor(sim.day / 60) + 1}</b> ${text}`, ...notes].slice(0, 7); };
/** The whole country, with room around it. */
function look(at = false): void {
  const { world } = sceneAt(key);
  const mine = CELLS.filter((h) => world.owner[h.i] === 0);
  const xs = mine.map((h) => h.x), ys = mine.map((h) => h.y), pad = 130;
  const l = Math.min(...xs) - pad, r = Math.max(...xs) + pad, t = Math.min(...ys) - pad, b = Math.max(...ys) + pad;
  const least = Math.max(painter.width / WORLD_W, painter.height / WORLD_H);
  const z = Math.max(least, Math.min(1.35, painter.width / (r - l), painter.height / (b - t)));
  const w = painter.width / 2 / z, h = painter.height / 2 / z;
  aim = { z, x: Math.min(LEFT + WORLD_W - w, Math.max(LEFT + w, (l + r) / 2)), y: Math.min(TOP + WORLD_H - h, Math.max(TOP + h, (t + b) / 2)) };
  if (at || calm.matches) Object.assign(cam, aim);
}
function redraw(smoothly: boolean): void {
  const next = keyOf(sim);
  // The names on the map show how many live there now.
  for (const t of sceneAt(next).world.towns) t.people = folkOf(sim.places.find((p) => OURS[p.site] === t.place)!);
  if (next === key) return;
  before = smoothly && key && !calm.matches ? key : undefined;
  grown = before === undefined ? 1 : 0;
  key = next;
  look();
}
function begin(knows: 1 | 2 | 3): void {
  sim = start(knows); key = 0; running = false; famine = 0; later = false; notes = [];
  note('Ten people settle at Ashvale.');
  redraw(false); look(true); show();
}
function day(): void {
  const old = sim;
  const could = canStep(MAP, old);
  sim = nextDay(MAP, sim, famine > 0);
  if (famine) { famine--; if (!famine) note(`Food is back. ${number(total(sim))} people are left.`); }
  if (sim.stage > old.stage) { later = false; note(`Your people are now ${sim.stage === 4 ? 'an' : 'a'} ${STAGES[sim.stage]!.toLowerCase()}. ${OPENS[sim.stage]}`); }
  if (sim.stage < old.stage) { later = false; note(`Too small for a whole year. Your people are ${sim.stage === 4 ? 'an' : 'a'} ${STAGES[sim.stage]!.toLowerCase()} again.`); }
  if (sim.places.length > old.places.length) note(`Settlers found ${OURS[sim.places[sim.places.length - 1]!.site]!.name}.`);
  for (const p of sim.places) {
    const was = old.places.find((q) => q.site === p.site);
    if (was && was.tier < p.tier && p.tier >= 2) note(`${OURS[p.site]!.name} is now a ${p.tier === 3 ? 'city' : 'town'}.`);
  }
  if (sim.low === 1) note('The Steward warns: we are too few for what we call ourselves. We have a year.');
  if (sim.low === 30) note('The Steward warns: half a year is left.');
  if (sim.low === 45) note('The Steward warns: one season is left.');
  if (!sim.low && old.low && sim.stage === old.stage) note('Large enough again. The danger is over.');
  if (canStep(MAP, sim) && !could && !later) { running = false; note(`${ASK[sim.stage + 1]} The choice is yours.`); }
  if (sim.day >= 3600) running = false;
}

const asking = (): boolean => canStep(MAP, sim) && !later;
function stateText(): string {
  if (famine) return `Famine. ${famine} days are left of it.`;
  if (sim.step) return `Becoming ${sim.stage === 3 ? 'an' : 'a'} ${STAGES[sim.stage + 1]!.toLowerCase()}. Ready in ${sim.step.left} days.`;
  if (sim.low) return `Too small for ${sim.stage === 4 ? 'an' : 'a'} ${STAGES[sim.stage]!.toLowerCase()}. In ${RULES.year - sim.low} days it falls back one stage.`;
  const far = loose(MAP, sim).size;
  if (far) return `${far} ${far === 1 ? 'place is' : 'places are'} too many to hold well. The furthest grow half as fast.`;
  if (sim.knows === 1 && sim.stage === 1) return 'A chiefdom needs a town, and towns need Bronze era knowledge.';
  return 'All is well.';
}
const html = (id: string, text: string): void => { if ($(id).innerHTML !== text) $(id).innerHTML = text; };
function show(): void {
  const { stage } = sim, far = loose(MAP, sim).size, way = wayOf(sim);
  document.querySelectorAll<HTMLElement>('#stages div').forEach((d, k) => { d.className = k === stage ? 'on' : k < stage ? 'past' : ''; });
  $('stage').textContent = STAGES[stage]!;
  $('rule').textContent = RULED[stage]!;
  $('people').textContent = number(total(sim));
  $('places').textContent = `${sim.places.length - far} of ${sim.places.length}`;
  $('year').textContent = String(Math.floor(sim.day / 60) + 1);
  const state = stateText();
  $('state').textContent = state;
  $('state').className = famine || sim.low || far ? 'bad' : '';
  $('play').textContent = running ? 'Pause' : sim.day ? 'Go on' : 'Let them grow';
  ($('play') as HTMLButtonElement).disabled = sim.day >= 3600;
  ($('famine') as HTMLButtonElement).disabled = famine > 0;
  ($('war') as HTMLButtonElement).disabled = sim.places.length < 2;
  ($('step') as HTMLButtonElement).disabled = !canStep(MAP, sim) || asking();
  const have = countOf(MAP, sim), up = sim.low ? floorOf(RULES.needs[stage]!) : RULES.needs[stage + 1];
  $('next').hidden = !up;
  if (up) {
    $('nextTitle').textContent = sim.low ? `To stay ${stage === 4 ? 'an' : 'a'} ${STAGES[stage]!.toLowerCase()}` : `Next: ${STAGES[stage + 1]}`;
    html('needs', (Object.keys(NEED) as (keyof Need)[]).filter((k) => up[k]).map((k) => `<div class="need"><span>${NEED[k]}</span><span class="bar"><i style="width:${Math.min(100, Math.round((have[k] / up[k]) * 100))}%"></i></span><span>${number(have[k])} of ${number(up[k])}</span></div>`).join(''));
  }
  $('ask').hidden = !asking();
  if (asking()) {
    const next = (stage + 1) as Stage, ways = WAYS[next];
    html('ask', `<b>${ASK[next]}</b><p class="soft">${OPENS[next]} It takes 15 days.${ways ? ' How will it be ruled?' : ''}</p>${ways ? ways.map((w) => `<button type="button" data-way="${w}">${WAY[w][0]}<small>${WAY[w][1]}</small></button>`).join('') : '<button type="button" data-way="yes">Yes</button>'}<button type="button" data-way="later">Not yet</button>`);
  }
  $('waysBox').hidden = !way;
  if (way) {
    const free = canChange(sim);
    html('ways', WAYS[stage]!.map((w) => `<button type="button" data-rule="${w}" aria-pressed="${w === way}" ${w !== way && !free ? 'disabled' : ''}>${WAY[w][0]}<small>${WAY[w][1]}</small></button>`).join(''));
    $('wayNote').textContent = free ? 'You can change it now.' : `It can change again in ${Math.max(1, RULES.year - (sim.day - sim.wayDay))} days.`;
  }
  html('eras', ERAS.map(([k, name]) => `<button type="button" data-era="${k}" aria-pressed="${sim.knows === k}" ${k < sim.knows && sim.day > 0 ? 'disabled' : ''}>${name}</button>`).join(''));
  html('log', notes.map((n) => `<li>${n}</li>`).join(''));
}

$('stages').innerHTML = STAGES.map((name, k) => `<div><img data-icon="${k}" alt="" width="30" height="30">${name}</div>`).join('');
const pick = (e: Event, name: string): string | undefined => (e.target as HTMLElement).closest<HTMLButtonElement>('button:not(:disabled)')?.dataset[name];
$('ask').onclick = (e) => {
  const way = pick(e, 'way');
  if (!way) return;
  if (way === 'later') { later = true; note('Not yet, you decide. You can take the step whenever you like.'); }
  else { sim = takeStep(MAP, sim, way === 'yes' ? undefined : (way as Way)); running = true; if (way !== 'yes') note(`You choose: ${WAY[way as Way][0].toLowerCase()}.`); }
  show();
  $('play').focus();
};
$('step').onclick = () => { later = false; running = false; show(); $('ask').scrollIntoView({ block: 'nearest' }); };
$('ways').onclick = (e) => { const w = pick(e, 'rule') as Way | undefined; if (!w) return; const was = sim; sim = changeWay(sim, w); if (was !== sim) note(`You choose: ${WAY[w][0].toLowerCase()}.`); show(); };
$('eras').onclick = (e) => {
  const k = Number(pick(e, 'era'));
  if (!k || k === sim.knows) return;
  if (!sim.day) begin(k as 1 | 2 | 3);
  else { sim = { ...sim, knows: k as 1 | 2 | 3 }; note(`Your people reach the ${ERAS[k - 1]![1]} era.`); show(); }
};
$('play').onclick = () => { if (!running && asking()) later = true; running = !running; show(); };
$('famine').onclick = () => { famine = RULES.year; note('The food is gone for a whole year.'); if (asking()) later = true; running = true; show(); };
$('war').onclick = () => {
  const had = sim.places.length;
  sim = loseWar(MAP, sim);
  note(`A war is lost, and ${had - sim.places.length} of ${had} places with it.`);
  redraw(true); show();
};
$('again').onclick = () => begin(sim.knows);

/** Marks on top of the picture: they explain the rule and are not part of the game's look. */
function marks(): void {
  const far = loose(MAP, sim);
  if (!far.size) return;
  const { c } = painter, t = THEMES[currentThemeName()], s = canvas.width / painter.width;
  c.setTransform(s, 0, 0, s, 0, 0);
  c.font = '600 13px Inter, "Segoe UI", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const site of far) {
    const [x, y] = painter.toScreen(OURS[site]!.cell.x, OURS[site]!.cell.y - 24, cam), w = c.measureText('Too far').width + 14;
    c.beginPath(); c.roundRect(x - w / 2, y - 12, w, 24, 12);
    c.fillStyle = t.uiSolid; c.fill(); c.strokeStyle = t.danger; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = t.danger; c.fillText('Too far', x, y + 1);
  }
  c.textBaseline = 'alphabetic';
}
function paint(seconds: number): void {
  painter.draw({ stage: key, before, grown, cam, time, seconds, lifted: false });
  marks();
}
/** Moves everything on by some seconds: 40 days a second. The picture changes at most twice a second. */
let drawn = 0;
function advance(seconds: number): void {
  if (!calm.matches) time += seconds;
  if (before !== undefined) { grown = Math.min(1, grown + seconds / 0.45); if (grown === 1) before = undefined; }
  const k = 1 - Math.exp(-seconds * 2.5);
  cam.x += (aim.x - cam.x) * k; cam.y += (aim.y - cam.y) * k; cam.z *= (aim.z / cam.z) ** k;
  if (!running) return;
  clock += seconds * 40; drawn += seconds;
  const days = Math.floor(clock), was = sim.stage;
  clock -= days;
  for (let n = 0; n < days && running; n++) day();
  if (days && (drawn > 0.5 || sim.stage !== was || !running)) { redraw(true); drawn = 0; }
  if (days) show();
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
new ResizeObserver(() => { painter.resize(); if (key) look(true); if (frozen) paint(0); }).observe(canvas);
function applyTheme(): void {
  const name = currentThemeName();
  shareWithStyles(THEMES[name]);
  painter.setTheme(name);
  document.querySelectorAll<HTMLImageElement>('[data-icon]').forEach((img) => (img.src = painter.icon(`stage${img.dataset.icon}@0`)));
  if (frozen) paint(0);
}
onThemeChange(applyTheme);
painter.resize();
applyTheme();
begin(2);
requestAnimationFrame(tick);

/** For the checks and the clip only: time moves when told to. */
Object.assign(window, {
  people: {
    freeze: () => { frozen = true; },
    advance: (seconds: number) => { advance(seconds); paint(seconds); },
    days: (n: number) => { for (let k = 0; k < n; k++) day(); before = undefined; redraw(false); look(true); show(); paint(0); },
    get sim() { return sim; },
    tooSmall: () => tooSmall(MAP, sim),
    aim: () => { look(true); paint(0); },
  },
});
