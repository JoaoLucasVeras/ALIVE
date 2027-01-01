// Lets a small people live by the game's own rules, and writes down what its places hold on some days, for the mockup.
// Jobs, gathering, crafting, building, stores, roads, meals, births and winter are the game's own code. Made up here: who works where
// and what is built (`plan`, because the AI for it is item 55), the second camp and its road (item 63), what they know (item 60)
// and the name of the tier (item 61).
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import { idToCell, distance, neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import { isWater } from '../../../../game/packages/mapgen/src/index.ts';
import type { Settlement, System, World } from '../../../../game/packages/sim/src/index.ts';
import { amountOf, buildRoad, costOf, createSettlement, createWorld, dayOf, fx, isWinter, openStore, planBuilding, putIn, roomFor, roomOf, step, SYSTEMS, TICKS_PER_DAY, toNumber, workersOf } from '../../../../game/packages/sim/src/index.ts';

const data = loadGameData(gameData), USED = ['labour', 'tools', 'gathering', 'crafting', 'construction', 'stores', 'eating', 'spoilage', 'population', 'environment'];
const FOODS = ['berries', 'wild_grain', 'game'], KNOWN = ['basket_weaving', 'charcoal_burning', 'fire_keeping', 'flint_knapping', 'foraging_lore', 'hide_working'];
const all = [...data.resources, ...data.goods], foodOf = (id: string) => all.find((row) => row.id === id)?.food ?? null, GROUPS = ['staple', 'protein', 'extras'] as const;
/** What a place builds besides houses, from how many people on. */
const WANTS: readonly [number, string][] = [[16, 'storehouse'], [22, 'knappers_hut'], [30, 'smokehouse'], [38, 'weaver_hut'], [44, 'tannery'], [52, 'charcoal_kiln']];
/** How much of each thing it likes to have. */
const KEEP: Record<string, number> = { stone: 30, reeds: 20, clay: 15, flint_tools: 30, baskets: 20, smoked_food: 90, hide_clothing: 25, charcoal: 30 };
const MADE_IN: Record<string, string> = { flint_tools: 'knappers_hut', baskets: 'weaver_hut', smoked_food: 'smokehouse', hide_clothing: 'tannery', charcoal: 'charcoal_kiln' };

export interface Shot { day: number; place: Settlement; store: Record<string, number>; room: { food: number; other: number }; homes: number; workers: number; shared: string[]; ate: string[]; foodDays: number }
export class Life {
  readonly world: World; readonly systems: System[]; ate: Record<number, string[]> = {}; lazy = false;
  constructor(seed: number) {
    this.world = createWorld({ seed, civilisations: 1, size: 'small' }, data); this.world.civilisations[0]!.technologies = [...KNOWN];
    this.systems = [{ name: 'plan', every: 'day', run: () => this.world.settlements.forEach((home) => this.plan(home)) }, ...SYSTEMS.filter(({ name }) => USED.includes(name)).map((system) => system.name !== 'eating' ? system : { ...system, run: (world: World, rules: typeof data) => {
      const before = world.stores.map(({ goods }) => new Map(goods.map(({ good, amount }) => [good, amount]))); (system.run as (w: World, d: typeof data) => void)(world, rules);
      world.stores.forEach((store, i) => { this.ate[store.id] = GROUPS.filter((group) => [...before[i]!].some(([good, had]) => foodOf(good) === group && had - amountOf(store, good) > 50)); });
    } } as System)];
  }
  found(region: number, name: string): Settlement {
    const id = this.world.settlements.length, home = { ...createSettlement(id, 0, region), name, people: fx(10) }; this.world.settlements.push(home); putIn(openStore(this.world, home), 'berries', fx(40)); return home;
  }
  plan(home: Settlement): void {
    const { world } = this, land = world.regions[home.regions[0]!]!, store = world.stores.find(({ id }) => id === home.store)!, held = (id: string) => toNumber(amountOf(store, id)), many = toNumber(home.people), day = dayOf(world);
    const sharing = world.settlements.filter((other) => other.store === home.store), meal = sharing.reduce((sum, { people }) => sum + toNumber(people), 0) * toNumber(data.defaults.people.foodPerDay), room = roomOf(world, sharing, data);
    if (!home.sites.some(({ building }) => building === 'house') && toNumber(roomFor(home, data)) - many < Math.max(1.5, many * 0.08)) planBuilding(home, 'house');
    const count = (list: readonly string[], what: string) => list.filter((id) => id === what).length, standing = [...home.buildings, ...home.sites.map(({ building }) => building)];
    const next = WANTS.find(([from, what], i) => many >= from && count(standing, what) < count(WANTS.slice(0, i + 1).map(([, id]) => id), what)); if (next && home.sites.length < 2) planBuilding(home, next[1]);
    const days = [...FOODS, 'smoked_food'].reduce((sum, id) => sum + held(id), 0) / meal, fish = FOODS.filter((id) => land.resources.includes(id) && held(id) < toNumber(room(id)) * 0.97);
    const shares: [string, number][] = [], hunger = this.lazy ? 1.2 : Math.max(0.5, Math.min(6, (isWinter(day, data) ? 16 : 24) / (days + 1)));
    for (const id of fish) shares.push([id, hunger * (id === 'berries' ? 1.2 : 1) * (held(id) < meal * 3 ? 1.6 : 1)]);
    const cost = home.sites.filter(({ work }) => work === 0).reduce((sum, { building }) => sum + costOf(data.buildings.find(({ id }) => id === building)!, new Set(KNOWN), data).reduce((a, { qty }) => a + toNumber(qty), 0), 0);
    shares.push(['wood', this.lazy ? 3 : Math.min(3, 0.4 + Math.max(0, cost + 25 - held('wood')) / 12)]);
    for (const id of ['stone', 'reeds', 'clay']) if (land.resources.includes(id) && held(id) < KEEP[id]! && many > 18) shares.push([id, id === 'stone' ? 0.8 : 0.5]);
    for (const [id, where] of Object.entries(MADE_IN)) if (home.buildings.includes(where) && held(id) < KEEP[id]! && (id !== 'hide_clothing' || held('hides') > 2) && (id !== 'baskets' || held('reeds') > 2) && (id !== 'flint_tools' || held('stone') > 2)) shares.push([id, id === 'flint_tools' ? 0.9 : 0.6]);
    if (home.sites.some(({ work }) => work > 0) || cost > 0 && cost <= held('wood') + 10) shares.push(['build', 1.1]);
    if (many > 24) shares.push(['learn', 0.5]); if (sharing.length > 1) shares.push(['haul', 0.5]);
    home.plan = shares.map(([id, share]) => ({ ...(id in MADE_IN ? { kind: 'craft', recipe: id } : id === 'build' || id === 'learn' || id === 'haul' ? { kind: id } : { kind: 'gather', resource: id }), share: fx(+share.toFixed(3)) }) as Settlement['plan'][number]);
  }
  next(days = 1): void { for (let i = 0; i < TICKS_PER_DAY * days; i++) step(this.world, data, [], this.systems); }
  shot(i = 0): Shot {
    const { world } = this, place = world.settlements[i]!, store = world.stores.find(({ id }) => id === place.store)!, sharing = world.settlements.filter((o) => o.store === place.store), room = roomOf(world, sharing, data);
    const goods = Object.fromEntries(store.goods.map(({ good, amount }) => [good, toNumber(amount)])), people = sharing.reduce((sum, o) => sum + Math.floor(toNumber(o.people)), 0);
    return structuredClone({ day: dayOf(world), place, store: goods, room: { food: toNumber(room('berries')), other: toNumber(room('wood')) }, homes: toNumber(roomFor(place, data)), workers: workersOf(place, data), shared: sharing.filter((o) => o !== place).map(({ name }) => name || 'Ashvale'), ate: this.ate[store.id] ?? [], foodDays: Object.entries(goods).filter(([id]) => foodOf(id)).reduce((sum, [, n]) => sum + n, 0) / (people * toNumber(data.defaults.people.foodPerDay)) });
  }
}
/** A world with land that has everything the plan asks for, and a second such region four steps away. */
export function settle(): { life: Life; second: number[] } {
  for (let seed = 1; seed < 60; seed++) {
    const life = new Life(seed), { regions, size } = life.world, good = (id: number, wants: string[]) => !isWater(regions[id]!) && wants.every((what) => regions[id]!.resources.includes(what));
    const first = regions.find(({ id }) => good(id, [...FOODS, 'wood', 'stone', 'reeds'])); if (!first) continue;
    const at = (id: number) => idToCell(size, id), from = new Map([[first.id, -1]]), open = [first.id];
    while (open.length) { const id = open.shift()!; if (distance(at(id), at(first.id)) === 4 && good(id, ['berries', 'game', 'wood'])) { const way = [id]; while (from.get(way.at(-1)!)! >= 0) way.push(from.get(way.at(-1)!)!); life.found(first.id, ''); return { life, second: way }; } for (const n of neighbourIds(size, id)) if (!from.has(n) && !isWater(regions[n]!) && distance(at(n), at(first.id)) <= 4) { from.set(n, id); open.push(n); } }
  }
  throw new Error('no such land');
}
export const join = (life: Life, way: number[]): void => way.slice(1).forEach((to, i) => buildRoad(life.world, way[i]!, to));
