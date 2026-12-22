import { currentThemeName, onThemeChange, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { type Frame, LEFT, type Look, Painter, TOP, WORLD_H, WORLD_W } from '../../011-larger-world/source/draw.ts';
import { CELLS } from '../../011-larger-world/source/land.ts';
import { TIERS } from '../../011-larger-world/source/peoples.ts';
import { begin, LAND, NAMES, placesOf, type Sample, worldOf } from './here.ts';
import { accepts, asksPeace, bestTerms, content, costOf, fightersOf, forecast, type Goal, makePeace, nextDay, planOf, pointsOf, type Push, RULES, diesOut, strength, type Terms, total, type War } from './model.ts';
import { useWarTheme } from './war-art.ts';
import { campOf, drawWar } from './war-draw.ts';
import { keyOf, sceneAt } from './worlds.ts';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const painter = new Painter($<HTMLCanvasElement>('map'));
const { canvas } = painter;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

type Case = 'equal' | 'stronger' | 'attacked';
const CASES: [Case, string][] = [['equal', 'Evenly matched'], ['stronger', 'You are larger'], ['attacked', 'They attack, with iron']];
const GOALS: [Goal, string, string][] = [
  ['raid', 'Raid', 'Carry off food and go home. No land changes hands.'],
  ['land', 'Land', 'Win the land along the border.'],
  ['place', 'A town', 'Take their largest town, with its land and people.'],
  ['loyal', 'Loyalty', 'They keep their land, but swear loyalty and pay tribute.'],
  ['all', 'Everything', 'Take every home. That people is gone for good.'],
];
const PUSHES: [string, string][] = [['Careful', '5 in 100 go'], ['Steady', '10 in 100 go'], ['All-out', '20 in 100 go']];
const n0 = (n: number): string => Math.round(n).toLocaleString('en-US');

let kase: Case = 'equal', goal: Goal = 'land', cause = true, push: Push = 1, seed = 1;
let war: War;
let you: 0 | 1 = 0;
let started = false, running = false, clock = 0, time = 0, frozen = false;
let key = 0, before: number | undefined, grown = 1;
let quiet = 0;
let notes: string[] = [];
let from: { camp: number; cell: number } | undefined;
interface Card { title: string; text: string; options: [string, string, () => void][] }
let card: Card | undefined;
/** Sieges and warnings already shown. */
let told = new Set<string>();
const cam: Look = { x: 0, y: 0, z: 1 };
let aim: Look = { ...cam }, wide = false;

const foe = (): 0 | 1 => (1 - you) as 0 | 1;
const name = (s: 0 | 1): string => NAMES[war.sides[s].civ]!;
const sample = (): Sample => (kase === 'stronger' ? 'stronger' : 'equal');
const placeName = (id: number | undefined): string => worldOf(sample()).towns.find((t) => t.place.id === id)?.place.name ?? '';
const note = (text: string): void => { notes = [`<b>Day ${war.day}</b> ${text}`, ...notes].slice(0, 9); };

function fit(cells: number[], pad: number, most: number): Look {
  const xs = cells.map((i) => CELLS[i]!.x), ys = cells.map((i) => CELLS[i]!.y);
  const l = Math.min(...xs) - pad, r = Math.max(...xs) + pad, t = Math.min(...ys) - pad, b = Math.max(...ys) + pad;
  const z = Math.max(painter.width / WORLD_W, painter.height / WORLD_H, Math.min(most, painter.width / (r - l), painter.height / (b - t)));
  const w = painter.width / 2 / z, h = painter.height / 2 / z;
  return { z, x: Math.min(LEFT + WORLD_W - w, Math.max(LEFT + w, (l + r) / 2)), y: Math.min(TOP + WORLD_H - h, Math.max(TOP + h, (t + b) / 2)) };
}
function look(at = false): void {
  const both = war.owner.flatMap((o, i) => (o === 0 || o === 1 ? [i] : []));
  const spot = war.fight ? [war.fight.cell, campOf(war), ...(war.places.find((p) => p.id === war.fight!.place)?.span ?? [])] : from ? [from.camp, from.cell] : both;
  aim = wide || !started ? fit(both, 110, 1.1) : fit(spot, 170, painter.width < 600 ? 1.05 : 1.55);
  if (at || calm.matches) Object.assign(cam, aim);
}
function redraw(smoothly: boolean): void {
  const next = keyOf(sample(), war, started && !war.end);
  for (const t of sceneAt(next).world.towns) { const p = war.places.find((q) => q.id === t.place.id); if (p) t.people = Math.floor(p.folk / 1000); }
  if (next === key) return;
  before = smoothly && key && !calm.matches ? key : undefined;
  grown = before === undefined ? 1 : 0;
  key = next;
}
function setup(): void {
  you = kase === 'attacked' ? 1 : 0;
  war = begin({ sample: sample(), attacker: kase === 'attacked' ? 1 : 0, goal, cause, seed, tools: kase === 'attacked' ? ['iron', 'bronze'] : undefined, push: you ? (goal === 'land' || goal === 'raid' ? 1 : 2) : push });
  if (you) war.sides[1].push = push;
  else war.sides[1].push = planOf(war, 1);
  started = false; running = false; clock = 0; quiet = 0; notes = []; card = undefined; told = new Set(); from = undefined; key = 0;
  redraw(false); look(true); show();
}
function start(): void {
  started = true; running = true;
  redraw(false);
  note(you ? 'Korran declares war. Its fighters gather, and yours do too.' : `You declare war${cause ? ', and you have a good reason' : ' without a good reason'}. Your fighters gather for a season.`);
  look(); show();
}
function finish(next: War): void {
  war = next; card = undefined; running = false;
  const e = war.end!, mine = war.sides[you].civ;
  if (e.by === 'gone') note(e.winner === mine ? 'Their last home falls. Korran is gone, and its places are yours.' : 'Your last home falls. Your people are gone. The game is over.');
  else if (e.by === 'raid') note(war.loot ? `${name(0)}’s raiders come home with ${n0(war.loot)} food.` : 'The raiders are beaten back and go home with nothing.');
  else if (e.by === 'tired') note(e.terms.keep ? `Nobody will fight on. The war dies out, and ${NAMES[e.winner]} keeps what it holds.` : 'Both sides are tired. Everything goes back to how it was.');
  else note(`Peace. ${NAMES[e.winner]} ${e.terms.loyal ? 'wins the loyalty of the other' : e.terms.tribute ? 'keeps what it holds, and gets a tenth of the other’s food for five years' : 'keeps what it holds'}.`);
  redraw(true); look(); show();
}
const words = (t: Terms): string => [t.loyal ? 'loyalty' : '', t.tribute ? 'tribute for five years' : '', 'what was won'].filter(Boolean).join(', ');
/** You are ahead: what you can ask for with what you have earned. */
function askTerms(theirs: boolean): Card {
  const have = pointsOf(war, you), out: Card['options'] = [];
  for (const t of [{ keep: true, tribute: false, loyal: false }, { keep: true, tribute: true, loyal: false }, { keep: true, tribute: false, loyal: true }] as Terms[]) {
    const cost = costOf(war, you, t);
    if (cost > have) continue;
    out.push([t.loyal ? 'Ask for loyalty' : t.tribute ? 'Keep it, and ask for tribute' : 'Keep what we hold', `${cost} of your ${have} points${t.loyal ? '. They keep their places and answer to you' : t.tribute ? '. A tenth of their food for five years' : ''}`, () => {
      if (theirs || accepts(LAND, war, foe(), t)) finish(makePeace(LAND, war, you, t));
      else { card = undefined; quiet = war.day + 30; note('Korran refuses. It is not tired or weak enough yet.'); running = true; show(); }
    }]);
  }
  out.push(['Fight on', 'Win more, and risk more', () => { card = undefined; quiet = war.day + 40; running = true; show(); }]);
  return { title: theirs ? 'Korran asks for peace' : 'Offer peace', text: 'You can ask for no more than you have earned.', options: out };
}
function theirTerms(): Card {
  const t = bestTerms(war, foe());
  return { title: 'Korran offers peace', text: `It asks for ${words(t)}.`, options: [
    ['Accept', 'The war ends, and for two years neither side can attack the other', () => finish(makePeace(LAND, war, foe(), t))],
    ['Fight on', 'You may win it back, or lose more', () => { card = undefined; quiet = war.day + 40; running = true; show(); }],
  ] };
}
const setPush = (p: Push): void => { push = p; war.sides[you].push = p; };
const go = (): void => { card = undefined; running = true; show(); };
function turning(): Card | undefined {
  const { fight } = war;
  if (!fight || war.day < RULES.gather) return undefined;
  const homes = war.places.filter((p) => p.civ === war.sides[you].civ), at = war.places.find((p) => p.id === fight.place);
  const id = `${war.ahead} ${fight.place}`;
  if (at && war.ahead === foe() && homes.length === 1 && !told.has('last')) {
    told.add('last');
    return { title: `${at.id === homes[0]!.id ? placeName(at.id) : ''} is your last home`, text: 'If it falls, your people are gone and the game is over.', options: [
      ['Everyone fights', 'All-out: 20 in 100 people go', () => { setPush(2); go(); }],
      ['Swear loyalty', 'You keep your home, pay a tenth of your food, and play on', () => finish(makePeace(LAND, war, foe(), { keep: true, tribute: false, loyal: true }))],
      ['Hold as we are', 'Nothing changes', go],
    ] };
  }
  if (at && at.tier > 0 && !told.has(id)) {
    told.add(id);
    const what = placeName(at.id);
    return war.ahead === you
      ? { title: `Your fighters stand before ${what}`, text: `A ${TIERS[at.tier].toLowerCase()} is hard to take. What should they do?`, options: [
        ['Shut it in', 'Slower. After 30 days its stores run low and its walls count for less', go],
        ['Storm it', 'Twice as fast, and you lose twice as many people', () => { war.fight!.storm = true; note(`Your fighters storm ${what}.`); go(); }],
      ] }
      : { title: `They stand before ${what}`, text: `If it falls, its people and land go with it.`, options: [
        ['Everyone fights', 'All-out: 20 in 100 people go', () => { setPush(2); go(); }],
        ['Hold as we are', `${PUSHES[war.sides[you].push]![0]} stays`, go],
      ] };
  }
  return undefined;
}
function day(): void {
  const old = war;
  if (old.day >= RULES.gather && old.day % RULES.clash === 0) war = { ...war, sides: war.sides.map((x, k) => (k === foe() ? { ...x, push: war.goal === 'raid' ? x.push : planOf(war, foe()) } : x)) as War['sides'] };
  if (war.fight) from = { camp: campOf(war), cell: war.fight.cell };
  const next = nextDay(LAND, war);
  if (next.end) { finish(next); return; }
  war = next;
  if (war.day === RULES.gather) note('The fighters have gathered. The fighting begins.');
  for (const p of war.places) { const was = old.places.find((q) => q.id === p.id)!; if (was.civ !== p.civ) note(`${placeName(p.id)} ${p.civ === war.sides[you].civ ? (p.from === p.civ ? 'is free again' : 'is yours, and restless for a year') : p.from === p.civ ? 'is theirs again' : 'is lost to Korran'}.`); }
  if (old.fight && war.owner[old.fight.cell] !== old.owner[old.fight.cell] && old.fight.place === undefined) note(`${NAMES[war.owner[old.fight.cell]!]} wins a region.`);
  if (old.ahead !== war.ahead) note(war.ahead === you ? 'You beat them back. Now your fighters go forward.' : 'You are beaten back. Now they come to you.');
  if (war.reached && !old.reached) note(you ? 'Korran has what it came for.' : 'You have what you came for. Now they have to agree to peace.');
  card = turning();
  const out = card ? undefined : diesOut(war);
  if (out) { finish(makePeace(LAND, war, out.winner, out.terms, 'tired')); return; }
  if (!card && war.day >= quiet && war.goal !== 'raid') {
    if (asksPeace(LAND, war, foe()) && (war.sides[foe()].morale < RULES.weary * 10 || content(war, you))) card = askTerms(true);
    else if (asksPeace(LAND, war, you) && content(war, foe())) card = theirTerms();
  }
  if (card) running = false;
}

const html = (id: string, text: string): void => { if ($(id).innerHTML !== text) $(id).innerHTML = text; };
const buttons = (list: { id: string; name: string; sub?: string; on?: boolean; off?: boolean }[]): string => list.map((b) => `<button type="button" data-id="${b.id}" ${b.on === undefined ? '' : `aria-pressed="${b.on}"`} ${b.off ? 'disabled' : ''}>${b.name}${b.sub ? `<small>${b.sub}</small>` : ''}</button>`).join('');
function show(): void {
  const over = !!war.end;
  $('setup').hidden = started; $('during').hidden = !started;
  const row = (s: 0 | 1): string => { const x = war.sides[s]; return `<div class="side"><i style="background:${x.civ ? 'var(--rival)' : 'var(--accent)'}"></i><b>${name(s)}</b><span>${n0(total(war, x.civ))} people</span><span>${n0(fightersOf(war, s))} fighters</span></div>`; };
  html('sides', row(you) + row(foe()));
  if (!started) {
    html('cases', buttons(CASES.map(([id, label]) => ({ id, name: label, on: kase === id }))));
    $('goalTitle').textContent = you ? 'What Korran wants' : 'Your goal';
    html('goals', buttons(GOALS.map(([id, label]) => ({ id, name: label, on: goal === id }))));
    const g = GOALS.find(([id]) => id === goal)!;
    $('goalText').textContent = goal === 'place' ? `${placeName(war.aim)}, with its land and people.` : you && goal === 'loyal' ? 'You would keep your land, but answer to Korran and pay tribute.' : you && goal === 'all' ? 'If your last home falls, the game is over.' : g[2];
    $('reasonBox').hidden = !!you;
    html('reasons', buttons([{ id: 'yes', name: 'A good reason', sub: `Both claim the same land. Trust ${goal === 'raid' ? '−15' : '−40'} with Korran`, on: cause }, { id: 'no', name: 'No reason', sub: goal === 'raid' ? 'Trust −30 with Korran' : 'Trust −60, and −20 with all who hear of it', on: !cause }]));
    const f = forecast(LAND, war, you), span = f.from === f.to ? `about ${f.from} days` : `${f.from} to ${f.to} days`;
    html('forecast', `<b>${you ? 'Korran gets it: ' : ''}${f.word.toLowerCase().replace(/^./, (l) => (you ? l : l.toUpperCase()))}</b><span>It would last ${span} and cost ${f.dead[0] === f.dead[1] ? f.dead[0] : `${f.dead[0]} to ${f.dead[1]}`} of your people.</span>`);
    $('begin').textContent = you ? 'Let it come' : 'Declare war';
  }
  html(started ? 'pushes2' : 'pushes', buttons(PUSHES.map(([label, sub], k) => ({ id: String(k), name: label, sub, on: war.sides[you].push === k, off: over }))));
  $('askBox').hidden = !card;
  if (card) html('askBox', `<b>${card.title}</b><p class="soft">${card.text}</p>${buttons(card.options.map(([label, sub], k) => ({ id: String(k), name: label, sub })))}`);
  if (started) {
    const { fight } = war, at = fight?.place !== undefined ? placeName(fight.place) : undefined;
    const state = over ? endText() : war.day < RULES.gather ? `Fighters gather. ${RULES.gather - war.day} days to go.` : !fight ? (war.ahead === you ? 'You hold what you came for.' : 'They hold what they came for.') : war.ahead === you ? (at ? `Taking ${at}${fight.days > RULES.stores ? ', its stores run low' : ''}` : 'Winning a region') : at ? `Defending ${at}` : 'Defending a region';
    $('state').textContent = state;
    $('fight').hidden = !fight || war.day < RULES.gather || over;
    if (fight) {
      const mine = strength(LAND, war, you, fight), theirs = strength(LAND, war, foe(), fight), pc = (n: number): string => (n === 100 ? '–' : `×${(n / 100).toFixed(2).replace(/0$/, '')}`);
      const line = (label: string, a: string, b: string): string => (a === '–' && b === '–' ? '' : `<tr><td>${label}</td><td>${a}</td><td>${b}</td></tr>`);
      html('parts', `<tr><th></th><th>You</th><th>Korran</th></tr>${line('Fighters', n0(mine.fighters), n0(theirs.fighters))}${line('Tools', pc(mine.tools), pc(theirs.tools))}${line('Morale', pc(mine.morale), pc(theirs.morale))}${line('Supplies', pc(mine.supply), pc(theirs.supply))}${line('Ground', pc(mine.ground), pc(theirs.ground))}${line('Walls', pc(mine.walls), pc(theirs.walls))}<tr class="sum"><td>Strength</td><td>${n0(mine.total)}</td><td>${n0(theirs.total)}</td></tr>`);
    }
    html('numbers', `<div><dt>Day</dt><dd>${war.day}</dd></div><div><dt>Your points</dt><dd>${pointsOf(war, you)}</dd></div><div><dt>Theirs</dt><dd>${pointsOf(war, foe())}</dd></div><div><dt>Your losses</dt><dd>${war.sides[you].dead}</dd></div>`);
    $('play').textContent = running ? 'Pause' : 'Go on';
    ($('play') as HTMLButtonElement).disabled = over || !!card;
    ($('offer') as HTMLButtonElement).disabled = over || !!card || war.day < RULES.gather || war.goal === 'raid' || (!pointsOf(war, you) && !pointsOf(war, foe()));
    $('pushBox').hidden = over; $('go').hidden = over;
    html('log', notes.map((x) => `<li>${x}</li>`).join(''));
  }
  $('wide').textContent = wide ? 'Show the fighting' : 'Show both peoples';
}
function endText(): string {
  const e = war.end!, mine = e.winner === war.sides[you].civ;
  if (e.by === 'gone') return mine ? 'Korran is gone.' : 'Your people are gone. The game is over.';
  if (e.by === 'raid') return war.loot ? (you ? 'They got away with your food.' : `The raid brought home ${n0(war.loot)} food.`) : you ? 'You beat the raiders back.' : 'The raid failed.';
  if (e.by === 'tired' && !e.terms.keep) return 'Peace, with everything as it was.';
  const got = mine ? 'You keep what you hold' : 'Korran keeps what it holds';
  return `Peace. ${got}${e.terms.tribute ? ' and get'.concat(mine ? '' : 's', ' tribute for five years') : ''}.${e.terms.loyal ? (mine ? ' Korran is loyal to you now.' : ' You are loyal to Korran now, and play on.') : ' Neither side can attack for two years.'}`;
}

const pick = (e: Event): string | undefined => (e.target as HTMLElement).closest<HTMLButtonElement>('button:not(:disabled)')?.dataset.id;
$('cases').onclick = (e) => { const k = pick(e) as Case | undefined; if (k) { kase = k; push = 1; setup(); } };
$('goals').onclick = (e) => { const k = pick(e) as Goal | undefined; if (k) { goal = k; setup(); } };
$('reasons').onclick = (e) => { const k = pick(e); if (k) { cause = k === 'yes'; setup(); } };
$('pushes').onclick = (e) => { const k = pick(e); if (k) { push = Number(k) as Push; setup(); } };
$('pushes2').onclick = (e) => { const k = pick(e); if (k) { setPush(Number(k) as Push); note(`You choose: ${PUSHES[push]![0].toLowerCase()}.`); show(); } };
$('askBox').onclick = (e) => { const k = pick(e); if (k && card) { card.options[Number(k)]![2](); $('play').focus({ preventScroll: true }); } };
$('begin').onclick = start;
$('play').onclick = () => { running = !running; show(); };
$('offer').onclick = () => { running = false; card = pointsOf(war, you) >= pointsOf(war, foe()) ? askTerms(false) : theirTerms(); show(); $('askBox').scrollIntoView({ block: 'nearest' }); };
$('wide').onclick = () => { wide = !wide; look(); show(); };
$('again').onclick = () => { seed++; setup(); };

function paint(seconds: number): void {
  const f: Frame & { over: (c: CanvasRenderingContext2D, px: number) => void } = {
    stage: key, before, grown, cam, time, seconds, lifted: false,
    over: (c, px) => drawWar(c, px, { started, war: started ? war : { ...war, fight: undefined, day: 0, end: undefined }, time, moving: seconds > 0, theme: currentThemeName(), z: cam.z, part: running ? clock : 0, from }),
  };
  painter.draw(f);
}
function advance(seconds: number): void {
  if (!calm.matches) time += seconds;
  if (before !== undefined) { grown = Math.min(1, grown + seconds / 0.45); if (grown === 1) before = undefined; }
  const k = 1 - Math.exp(-seconds * 2.2);
  cam.x += (aim.x - cam.x) * k; cam.y += (aim.y - cam.y) * k; cam.z *= (aim.z / cam.z) ** k;
  if (!running) return;
  clock += seconds * 6;
  const days = Math.floor(clock);
  clock -= days;
  for (let n = 0; n < days && running; n++) day();
  if (days) { redraw(true); look(); show(); }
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
  const theme = currentThemeName();
  shareWithStyles(THEMES[theme]);
  painter.setTheme(theme);
  useWarTheme(theme);
  if (frozen && key) paint(0);
}
onThemeChange(applyTheme);
painter.resize();
applyTheme();
setup();
requestAnimationFrame(tick);

/** For the checks and the clip only: time moves when told to. */
Object.assign(window, {
  warPage: {
    freeze: () => { frozen = true; },
    advance: (seconds: number) => { advance(seconds); paint(seconds); },
    /** Runs until a card opens or some days have passed. */
    days: (n: number) => { for (let k = 0; k < n && !card && !war.end; k++) day(); running = !card && !war.end; before = undefined; redraw(false); before = undefined; grown = 1; look(true); show(); paint(0.016); },
    get war() { return war; },
    get card() { return card?.title; },
    aim: (z?: number) => { look(true); if (z) { cam.z = z; aim.z = z; } paint(0.016); },
    largest: () => placesOf(sample(), 1)[0]!.place.name,
  },
});
