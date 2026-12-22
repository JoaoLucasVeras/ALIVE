/**
 * What one people can learn and build in each era, worked out from the game's own design data.
 * Two things can be changed: the kind of world, and how the first buildings of a late era are paid for.
 */
import json from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import { everythingReachable } from '../../../../game/packages/data/src/everything-reachable.ts';
import { loadGameData } from '../../../../game/packages/data/src/load-game-data.ts';
import type { GameData } from '../../../../game/packages/data/src/types.ts';

export const DATA: GameData = loadGameData(json);
export interface World {
  /** False on a world with one continent: nothing that needs a region across the ocean can be learned. */
  overseas: boolean;
  /** The proposed rule: a people that cannot make an era's building materials yet pays the price of the era before. */
  olderPrice: boolean;
}
/** The eras whose first buildings cost what only they make, once bricks, planks, cut stone and iron can be made by hand. */
export const STUCK = ['industrial', 'modern'];

function changed({ overseas, olderPrice }: World): GameData {
  const priceOf = (era: string) => {
    const before = DATA.eras[DATA.eras.findIndex(({ id }) => id === era) - 1]!.id;
    return DATA.buildings.find((b) => b.era === before && b.id !== 'landmark')!.costs[0]!;
  };
  return {
    ...DATA,
    technologies: DATA.technologies.filter((t) => overseas || t.needsRegion === null),
    buildings: DATA.buildings.map((b) => (olderPrice && STUCK.includes(b.era) ? { ...b, costs: [...b.costs, priceOf(b.era)] } : b)),
  };
}

export type Why = 'ocean' | 'price' | null;
export interface EraView {
  id: string;
  technologies: { id: string; name: string; branch: string; effect: string; signature: boolean; why: Why }[];
  buildings: { id: string; name: string; makes: string[]; why: Why }[];
}
export function look(world: World): EraView[] {
  const now = everythingReachable(changed(world)), anywhere = everythingReachable(changed({ ...world, overseas: true }));
  const good = new Map(DATA.goods.map((g) => [g.id, g.name]));
  // Out of reach even with an ocean to cross: then it is the price. Otherwise it is the ocean.
  const why = (id: string, set: 'known' | 'built'): Why => (now[set].has(id) ? null : anywhere[set].has(id) ? 'ocean' : 'price');
  return DATA.eras.map(({ id }) => ({
    id,
    technologies: DATA.technologies.filter((t) => t.era === id).sort((a, b) => a.research - b.research || (a.id < b.id ? -1 : 1))
      .map((t) => ({ id: t.id, name: t.name, branch: t.branch, effect: t.effect, signature: t.signature, why: why(t.id, 'known') })),
    buildings: DATA.buildings.filter((b) => b.era === id)
      .map((b) => ({ id: b.id, name: b.name, makes: b.recipes.map((r) => good.get(DATA.recipes.find((x) => x.id === r)!.makes)!), why: why(b.id, 'built') })),
  }));
}
export const total = (eras: EraView[]) => {
  const all = eras.flatMap((e) => e.technologies), built = eras.flatMap((e) => e.buildings);
  return { learned: all.filter((t) => !t.why).length, technologies: all.length, built: built.filter((b) => !b.why).length, buildings: built.length };
};
