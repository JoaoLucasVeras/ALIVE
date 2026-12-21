import type { GameData, Ingredient } from './types.ts';

/**
 * What one people could ever research, build and make without trading, given endless time and
 * every kind of land. Finds designs that block themselves, such as a building that costs what
 * only it can make. For tests and design checks, not for the game.
 */
export function everythingReachable(data: GameData) {
  const known = new Set<string>();
  const built = new Set<string>();
  const have = new Set<string>();
  const canPay = (costs: Ingredient[]) =>
    costs.every(({ goods }) => goods.some((g) => have.has(g)));
  const unlocked = (technology: string | null) => technology === null || known.has(technology);
  const eraBefore = (era: string) => data.eras[data.eras.findIndex(({ id }) => id === era) - 1]?.id;
  const knownIn = (era: string | undefined) =>
    data.technologies.filter((row) => row.era === era && known.has(row.id)).length;
  const { signatureAfterTechnologies } = data.defaults.research;

  let before = -1;
  while (known.size + built.size + have.size > before) {
    before = known.size + built.size + have.size;
    for (const { id, technology } of data.resources) if (unlocked(technology)) have.add(id);
    for (const { id, era, signature, requires, needs } of data.technologies) {
      const eraIsOpen = !signature || knownIn(eraBefore(era)) >= signatureAfterTechnologies;
      const canLearn = requires.every((r) => known.has(r)) && needs.every((n) => have.has(n.good));
      if (eraIsOpen && canLearn) known.add(id);
    }
    for (const { id, technology, costs } of data.buildings) {
      if (unlocked(technology) && costs.some((cost) => canPay(cost.materials))) built.add(id);
    }
    for (const { makes, building, technology, byHand, ways } of data.recipes) {
      const hasPlace = byHand || built.has(building);
      const way = ways.some((w) => unlocked(w.technology) && canPay(w.inputs));
      if (unlocked(technology) && hasPlace && way) have.add(makes);
    }
  }
  return { known, built, have };
}
