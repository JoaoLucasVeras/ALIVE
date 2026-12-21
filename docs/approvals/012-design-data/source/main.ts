// The page of report 012. It runs the game's own loader on the game's own data.
import json from '../../../../game/packages/data/game_data.json';
import { GameDataError, loadGameData } from '../../../../game/packages/data/src/index.ts';
import type { Ingredient, RecipeInput } from '../../../../game/packages/data/src/index.ts';

const data = loadGameData(json);
const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));
const things = byId([...data.resources, ...data.goods]);
const resources = byId(data.resources);
const recipes = byId(data.recipes);
const buildings = byId(data.buildings);
const technologies = byId(data.technologies);
const eras = byId(data.eras);

const $ = (id: string) => document.getElementById(id) as HTMLElement;
type Part = Node | string;
function el(tag: string, props: Record<string, string>, ...children: Part[]): HTMLElement {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}
const nameOf = (id: string) => things.get(id)?.name ?? id;
const lower = (id: string) => nameOf(id).toLowerCase();
const plain = (value: number) => String(value / 1000);

function link(id: string, text = lower(id)): HTMLElement {
  const button = el('button', { class: 'link', type: 'button' }, text);
  button.addEventListener('click', () => show(id, true));
  return button;
}
function amount({ goods, qty }: Ingredient): Part[] {
  if (goods.length > 5) return [`${plain(qty)} of any food`];
  return [`${plain(qty)} `, ...goods.flatMap((id, i) => (i ? [' or ', link(id)] : [link(id)]))];
}
const join = (parts: Part[][]) => parts.flatMap((part, i) => (i ? [' + ', ...part] : part));
const input = (at: RecipeInput) => [...amount(at), ...(at.wears ? [' (wears out slowly)'] : [])];

function show(id: string, moveFocus = false): void {
  const thing = things.get(id);
  if (!thing) return;
  ($('pick') as HTMLSelectElement).value = id;
  const rows: [string, Part[]][] = [];
  const resource = resources.get(id);
  const recipe = recipes.get(id);
  if (resource) {
    rows.push(['Found', [resource.found]]);
    rows.push(['One worker gathers', [`${plain(resource.perWorkerPerDay)} a day, without tools`]]);
    const by = resource.technology && technologies.get(resource.technology);
    rows.push(['Available', [by ? `After ${by.name} (${eras.get(by.era)?.name})` : 'From the start']]);
  }
  if (recipe) {
    recipe.ways.forEach((way, i) => {
      const needs = way.technology && technologies.get(way.technology)?.name;
      const made = way.inputs.length > 0 ? join(way.inputs.map(input)) : ['Nothing'];
      rows.push([i ? 'Or from' : 'Made from', [...made, needs ? `, once you know ${needs}` : '']]);
    });
    const place = buildings.get(recipe.building);
    const technology = technologies.get(recipe.technology);
    const era = technology && eras.get(technology.era);
    const days = era?.batchDays;
    rows.push(['One batch', [`${plain(recipe.qty)} in ${days ? `${plain(days)} days` : 'a time not decided yet'}`]]);
    if (recipe.byHand && days) {
      const slow = (days * data.defaults.crafting.byHandTimeMultiplier) / 1000;
      rows.push(['By hand', [`${plain(slow)} days, without the building`]]);
    }
    if (place) {
      const cost = place.costs[0]?.materials.map(amount) ?? [];
      rows.push(['Building', [`${place.name}, which costs `, ...join(cost)]]);
    }
    if (technology) rows.push(['Unlocked by', [`${technology.name} (${era?.name})`]]);
  }
  if (thing.food) {
    const rate = thing.spoilsPercentPerDay;
    const spoils = rate === null ? 'spoiling not decided yet' : `${plain(rate)}% spoils a day`;
    rows.push(['Food group', [`${thing.food[0]?.toUpperCase()}${thing.food.slice(1)}, ${spoils}`]]);
  }
  const uses = data.recipes.filter((row) =>
    row.ways.some((way) => way.inputs.some((at) => at.goods.length < 6 && at.goods.includes(id))),
  );
  if (uses.length > 0) {
    rows.push(['Used to make', uses.flatMap((row, i) => (i ? [', ', link(row.id)] : [link(row.id)]))]);
  }
  const list = el('dl', {}, ...rows.map(([term, parts]) => el('div', {}, el('dt', {}, term), el('dd', {}, ...parts))));
  $('card').replaceChildren(el('h2', { tabindex: '-1' }, thing.name), list);
  if (moveFocus) $('card').querySelector('h2')?.focus();
}

type Raw = typeof json;
const row = <T extends { id: string }>(rows: T[], id: string) => rows.find((r) => r.id === id) as T;
const MISTAKES: [string, (copy: Raw) => void][] = [
  ['Bronze needs “mithril”', (d) => (row(d.recipes, 'bronze').ways[0]!.inputs[0]!.goods = ['mithril'])],
  ['Bronze needs less than nothing', (d) => (row(d.recipes, 'bronze').ways[0]!.inputs[0]!.qty = -2)],
  ['Agriculture waits for milling', (d) => row(d.technologies, 'agriculture').requires.push('milling')],
  ['The Iron era loses its ★ technology', (d) => (row(d.technologies, 'iron_working').signature = false)],
  ['The smelter is removed', (d) => (d.buildings = d.buildings.filter((b) => b.id !== 'smelter'))],
];

function report(problems: readonly string[], what: string): void {
  const ok = problems.length === 0;
  $('result').className = ok ? 'ok' : 'no';
  $('result').replaceChildren(
    el('b', {}, ok ? 'Accepted. Every reference leads somewhere.' : `Refused: ${what}`),
    ...(ok ? [] : [el('ul', {}, ...problems.map((problem) => el('li', {}, problem)))]),
  );
}

function tryWith(what: string, change: (copy: Raw) => void): void {
  const copy = structuredClone(json);
  change(copy);
  try {
    loadGameData(copy);
    report([], what);
  } catch (error) {
    if (!(error instanceof GameDataError)) throw error;
    report(error.problems, what);
  }
}

const group = (label: string, rows: { id: string; name: string }[]) =>
  el('optgroup', { label }, ...rows.map(({ id, name }) => el('option', { value: id }, name)));
$('pick').append(group('Gathered', data.resources), group('Made', data.goods));
$('pick').addEventListener('change', (event) => show((event.target as HTMLSelectElement).value));
const counts: [number, string][] = [
  [data.resources.length, 'resources'],
  [data.goods.length, 'goods'],
  [data.recipes.length, 'recipes'],
  [data.buildings.length, 'buildings'],
  [data.technologies.length, 'technologies'],
];
$('counts').append(...counts.map(([n, what]) => el('div', {}, el('b', {}, String(n)), what)));
const mistakes: [string, (copy: Raw) => void][] = [['The real data', () => undefined], ...MISTAKES];
for (const [what, change] of mistakes) {
  const button = el('button', { type: 'button' }, what);
  button.addEventListener('click', () => tryWith(what, change));
  $('mistakes').append(button);
}
show('bronze');
tryWith('The real data', () => undefined);
