// The made-up people of report 051. The world, its days, winters, what each people sees and what grows back are the game's own
// code. Everything this people does is made up here, because the rules and the AI for it come later: growing (item 55), founding
// camps (item 63), tiers and regions that are added (items 61 and 119), land around a place (item 62), and cutting its forests.
import type { GameData } from '../../../../game/packages/data/src/index.ts';
import { distance, idToCell, neighbourIds } from '../../../../game/packages/hex/src/index.ts';
import { isWater } from '../../../../game/packages/mapgen/src/index.ts';
import type { Settlement, System, World } from '../../../../game/packages/sim/src/index.ts';
import { createSettlement, dayOf, FOG, fx, isWinter, lookAround, SYSTEMS, toNumber } from '../../../../game/packages/sim/src/index.ts';

const NAMES = ['Oakridge', 'Stonegate', 'Riverbend', 'Embervale', 'Fenwood', 'Hearthmere', 'Dawnwater', 'Willowford', 'Foxhollow', 'Windmoor', 'Amberfield'];
/** How large each place becomes. The first home is the largest. */
const MOST = [420, 60, 150, 34, 90, 28, 240, 70, 45, 120, 24, 80], APART = 3, FOUND_AFTER = 25;

/** Ten people walk to the nearest free land that this people has seen. They look around on the way. */
function found(world: World, own: Settlement[]): void {
  const home = own[0]!; lookAround(world, 0, home.regions[0]!, 3 + own.length);
  const at = (id: number) => idToCell(world.size, id), far = (id: number) => distance(at(home.regions[0]!), at(id));
  const [spot] = world.regions.filter((r) => r.fog[0] !== FOG.unknown && r.owner === null && !isWater(r) && r.mix[0]?.terrain !== 'mountain' && own.every(({ regions }) => regions.every((id) => distance(at(id), at(r.id)) >= APART))).sort((a, b) => far(a.id) - far(b.id) || a.id - b.id);
  if (!spot) return;
  const id = Math.max(...world.settlements.map((s) => s.id)) + 1;
  world.settlements.push({ ...createSettlement(id, 0, spot.id), name: NAMES[own.length - 1] ?? '', people: fx(10) }); home.people -= 10_000; spot.owner = 0;
}
/** One region for every hundred people, a tier by the number of people, and a ring of land from a village on. */
function spread(world: World, home: Settlement): void {
  const people = toNumber(home.people), region = (id: number) => world.regions[id]!, around = (ids: number[]) => ids.flatMap((id) => neighbourIds(world.size, id));
  home.tier = people >= 400 ? 'city' : people >= 200 ? 'town' : people >= 50 ? 'village' : 'camp';
  while (home.regions.length * 100 < people) { const next = around(home.regions).find((id) => !isWater(region(id)) && !world.settlements.some((s) => s.regions.includes(id))); if (next === undefined) break; home.regions.push(next); }
  for (const id of [...home.regions, ...(home.tier === 'camp' ? [] : around(home.regions))]) if (region(id).owner === null && !isWater(region(id))) region(id).owner = 0;
}
export const RULES: readonly System[] = [{ name: 'made-up people', every: 'day', run(world: World, data: GameData) {
  const own = world.settlements.filter(({ civ }) => civ === 0), day = dayOf(world), winter = isWinter(day, data);
  own.forEach((home, i) => {
    // Two in a hundred a day in the warm seasons, and a few are lost in winter.
    home.people = Math.min((MOST[i] ?? 40) * 1000, Math.round(home.people * (winter ? 0.998 : 1.02))); spread(world, home);
    const near = new Set([...home.regions, ...neighbourIds(world.size, home.regions[0]!)]);
    for (const wood of world.deposits) if (wood.resource === 'wood' && near.has(wood.region)) wood.left = Math.max(0, wood.left - Math.round(home.people / 25));
  });
  if (own[0] && toNumber(own[0].people) >= 30 && day % FOUND_AFTER === 5 && own.length < MOST.length) found(world, own);
} }, ...SYSTEMS];
