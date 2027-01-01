// The made-up people of report 052. The world, its days, winters, what each people sees and what grows back are the game's own
// code. Everything this people does is made up here, because the rules and the AI for it come later: growing and building (item 55),
// founding camps (item 63) and tiers (item 61). Nobody pays for a building. Work on it takes the days the rules ask for, with up to five builders on each.
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import { distance, idToCell, neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import { isWater } from '../../../../game/packages/mapgen/src/index.ts';
import type { Settlement, System, World } from '../../../../game/packages/sim/src/index.ts';
import { createSettlement, dayOf, FOG, fx, isWinter, lookAround, planBuilding, SYSTEMS, toNumber } from '../../../../game/packages/sim/src/index.ts';

const NAMES = ['Oakridge', 'Stonegate', 'Riverbend', 'Embervale', 'Fenwood'];
/** How large each place becomes. More than 100 people need a second region, which comes with items 109 and 119. */
const MOST = [100, 100, 60, 85, 34, 50], APART = 4, FOUND_AFTER = 20;
/** What a place builds besides houses, and with how many people. */
const WANTS: readonly [people: number, building: string][] = [[14, 'storehouse'], [17, 'knappers_hut'], [21, 'farm'], [26, 'weaver_hut'], [31, 'smokehouse'], [36, 'tannery'], [42, 'charcoal_kiln'], [48, 'farm'], [75, 'farm']];

/** Ten people walk to the nearest free land that this people has seen. They look around on the way. */
function found(world: World, own: Settlement[]): void {
  const home = own[0]!; lookAround(world, 0, home.regions[0]!, 4 + own.length);
  const at = (id: number) => idToCell(world.size, id), far = (id: number) => distance(at(home.regions[0]!), at(id));
  const [spot] = world.regions.filter((r) => r.fog[0] !== FOG.unknown && r.owner === null && !isWater(r) && r.mix[0]?.terrain !== 'mountain' && own.every(({ regions }) => regions.every((id) => distance(at(id), at(r.id)) >= APART))).sort((a, b) => far(a.id) - far(b.id) || a.id - b.id);
  if (!spot) return;
  const id = Math.max(...world.settlements.map((s) => s.id)) + 1;
  world.settlements.push({ ...createSettlement(id, 0, spot.id), name: NAMES[own.length - 1] ?? '', people: fx(10) }); spot.owner = 0;
}
/** Plans at most one building a day: a house when people will have no room soon, and else what the place wants next. */
function plan(home: Settlement): void {
  const { people } = home; if (home.sites.length > 1) return;
  const all = [...home.buildings, ...home.sites.map(({ building }) => building)], count = (what: string) => all.filter((id) => id === what).length, begin = (what: string): void => planBuilding(home, what), many = toNumber(people), wanted = new Map<string, number>();
  if (10 + count('house') * 5 < Math.min(many + 2, 100)) return begin('house');
  for (const [from, what] of WANTS) { if (many < from) return; wanted.set(what, (wanted.get(what) ?? 0) + 1); if (count(what) < wanted.get(what)!) return begin(what); }
}
/** One in six builds. */
function work(home: Settlement, data: GameData): void {
  let left = Math.max(2, Math.floor(toNumber(home.people) / 6));
  for (const site of [...home.sites]) {
    const days = toNumber(data.buildings.find(({ id }) => id === site.building)!.days), done = Math.min(5, left, days - toNumber(site.work)); site.work = fx(toNumber(site.work) + done); left -= done;
    if (toNumber(site.work) >= days) { home.sites.splice(home.sites.indexOf(site), 1); home.buildings.push(site.building); }
  }
}
export const RULES: readonly System[] = [{ name: 'made-up people', every: 'day', run(world: World, data: GameData) {
  const own = world.settlements.filter(({ civ }) => civ === 0), day = dayOf(world), winter = isWinter(day, data);
  own.forEach((home, i) => {
    // Two in a hundred a day in the warm seasons, twice as many while the place is small, and a few are lost in winter.
    home.people = Math.min((MOST[i] ?? 40) * 1000, Math.round(home.people * (winter ? 0.998 : home.people < 40_000 ? 1.04 : 1.02))); plan(home); work(home, data);
    home.tier = home.people >= 50_000 ? 'village' : 'camp';
    if (home.tier === 'village') for (const id of neighbourIds(world.size, home.regions[0]!)) if (world.regions[id]!.owner === null && !isWater(world.regions[id]!)) world.regions[id]!.owner = 0;
    const near = new Set([...home.regions, ...neighbourIds(world.size, home.regions[0]!)]);
    for (const wood of world.deposits) if (wood.resource === 'wood' && near.has(wood.region)) wood.left = Math.max(wood.size / 2, wood.left - Math.round(home.people / 60));
  });
  if (own[0] && toNumber(own[0].people) >= 20 && day % FOUND_AFTER === 5 && own.length < MOST.length) found(world, own);
} }, ...SYSTEMS];
