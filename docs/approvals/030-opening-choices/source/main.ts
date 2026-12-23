// The page of report 030. The choices, their rules and the worlds are the game's own code, and the names of the choices
// come from the game's panels. Only the form and the list of worlds are this page's: the real screens are a later step.
import { FOCUS_NAMES, LEVEL_NAMES, LIFE } from '../../../../game/apps/client/src/panels/words.ts';
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import type { FocusArea, FocusLevel, LifeArea, LifeChoice, OpeningChoices, World } from '../../../../game/packages/sim/src/index.ts';
import { applyOpening, checkOpening, createWorld, FOCUS_AREAS, FOCUS_LEVELS, hashWorld, LIFE_AREAS } from '../../../../game/packages/sim/src/index.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
const data = loadGameData(gameData), PEOPLES = ['Your people', 'First rival', 'Second rival'];
const REFUSED: Record<string, string> = { 'two areas are already high': 'Two areas are already High. Lower one first.', 'unknown value': 'The game does not know this choice.' };

/** What each people chose. `{}` is a people that skipped the opening. */
let openings: OpeningChoices[] = [{}, {}, {}], who = 0;
/** The worlds started on this page, the newest first. */
let worlds: { number: number; seed: number; print: string; land: string; world: World }[] = [], started = 0;

const start = (seed: number, choices: readonly OpeningChoices[]): World => createWorld({ seed, civilisations: 3, size: 'small', openings: choices }, data);
const print = (world: World): string => hashWorld(world).replace(/(.{4})(?=.)/g, '$1 ');
const seedNow = (): number => { const box = $<HTMLInputElement>('seed'); if (!/^\d{1,9}$/.test(box.value)) box.value = '6'; return Number(box.value); };

function begin(): void {
  try {
    const seed = seedNow(), world = start(seed, openings);
    worlds = [{ number: ++started, seed, print: print(world), land: JSON.stringify([world.regions, world.starts, world.deposits]), world }, ...worlds].slice(0, 5);
    $('refused').hidden = true;
  } catch {
    // The game made no world. It also says whose choices are not allowed, and why.
    const id = openings.findIndex((choices) => checkOpening(choices));
    $('refused').hidden = false; $('refused').textContent = `The game refused, and made no world. ${PEOPLES[id]}: ${REFUSED[checkOpening(openings[id]!)!]!}`;
  }
  $('which').textContent = $('refused').hidden ? 'The new world' : 'Still here: the world before';
  draw();
}

function drawForm(): void {
  const now = applyOpening(openings[who]!), refusal = checkOpening(openings[who]!);
  $('who').innerHTML = PEOPLES.map((name, i) => `<button data-who="${i}" aria-pressed="${i === who}">${name}</button>`).join('');
  $('focus').innerHTML = FOCUS_AREAS.map((area) => `<div class="row"><span>${FOCUS_NAMES[area]}</span><div class="seg" role="group" aria-label="${FOCUS_NAMES[area]}">${FOCUS_LEVELS.map((level) => `<button data-area="${area}" data-level="${level}" aria-pressed="${now.focus[area] === level}">${LEVEL_NAMES[level]}</button>`).join('')}</div></div>`).join('');
  $('life').innerHTML = LIFE_AREAS.map((area) => `<div class="row"><label for="life-${area}">${LIFE[area].name}</label><select id="life-${area}" data-life="${area}">${LIFE[area].choices.map(([title], i) => `<option value="${i}"${now.wayOfLife[area] === i ? ' selected' : ''}>${title}</option>`).join('')}</select></div>`).join('');
  $('note').textContent = refusal ? REFUSED[refusal]! : '';
}
/** What differs from the usual start, in the words of the game's panels, read from the world itself. */
function told(world: World, id: number): string {
  const { focus, wayOfLife } = world.civilisations[id]!, at = (level: FocusLevel): string => FOCUS_AREAS.filter((area) => focus[area] === level).map((area) => FOCUS_NAMES[area]).join(', ');
  const lines = [['High', at('high')], ['Low', at('low')], ...LIFE_AREAS.filter((area) => wayOfLife[area] !== 1).map((area) => [LIFE[area].name, LIFE[area].choices[wayOfLife[area]][0]])].filter(([, is]) => is);
  return lines.length ? lines.map(([what, is]) => `<div><dt>${what}</dt><dd>${is}</dd></div>`).join('') : '<div><dd>Everything Normal, the middle way of life</dd></div>';
}
function drawWorld(): void {
  const [now, last] = worlds; if (!now) return;
  $('print').textContent = now.print;
  $('verdict').textContent = !last ? 'The first world on this page' : now.print === last.print ? 'Exactly the same world as the one before' : now.land === last.land ? 'Same map as the world before, other choices' : 'Another map than the world before';
  $('verdict').className = last && now.print === last.print ? 'same' : '';
  $('holds').innerHTML = PEOPLES.map((name, id) => `<section><h3>${name}</h3><dl>${told(now.world, id)}</dl></section>`).join('');
  $('list').innerHTML = worlds.map((w) => `<tr${w.print === now.print ? ' class="same"' : ''}><td>${w.number}</td><td>${w.seed}</td><td><code>${w.print}</code></td></tr>`).join('');
}
const draw = (): void => { drawForm(); drawWorld(); };

const HIGH3 = { focus: { trade: 'high', technology: 'high', culture: 'high' } } as const;
const MINE: OpeningChoices = { focus: { expansion: 'high', trade: 'low', technology: 'high' }, wayOfLife: { work: 2, food: 0, land: 0, neighbours: 0 } };
const TRIES: Record<string, () => void> = {
  skip: () => { openings = [{}, {}, {}]; }, mine: () => { openings = [MINE, {}, {}]; }, again: () => {},
  three: () => { openings = [HIGH3, {}, {}]; }, rival: () => { openings = [MINE, { focus: { trade: 'high', diplomacy: 'high', culture: 'low' }, wayOfLife: { learning: 1, newcomers: 0 } }, {}]; },
};
function change(part: OpeningChoices): void {
  const { focus, wayOfLife } = applyOpening(openings[who]!);
  openings = openings.map((one, i) => (i === who ? { focus: { ...focus, ...part.focus }, wayOfLife: { ...wayOfLife, ...part.wayOfLife } } : one)); drawForm();
}
document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button'); if (!button) return;
  const { try: name, who: other, area, level } = button.dataset;
  if (name) { who = 0; TRIES[name]!(); begin(); }
  if (other) { who = Number(other); drawForm(); $('who').querySelectorAll('button')[who]!.focus(); }
  if (area) { change({ focus: { [area as FocusArea]: level as FocusLevel } }); document.querySelector<HTMLElement>(`[data-area=${area}][data-level=${level}]`)!.focus(); }
  if (button.id === 'start') begin();
});
$('life').onchange = (event) => { const box = event.target as HTMLSelectElement; change({ wayOfLife: { [box.dataset.life as LifeArea]: Number(box.value) as LifeChoice } }); $(box.id).focus(); };
/** For the report's own checks: the fingerprint of a world with these choices. */
Object.assign(globalThis, { alive: { print: (seed: number, choices: OpeningChoices[]) => hashWorld(start(seed, choices)) } });
begin();
