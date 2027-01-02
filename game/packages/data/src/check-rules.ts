import { fx } from './fx.ts';
import type { Effect, GameData, Technology } from './types.ts';

/**
 * The rules that need more than one row to check. Adds a message to `problems` for each one that
 * is broken. References that lead nowhere were already reported, so they are skipped here.
 */
export function checkRules(data: GameData, problems: string[]): void {
  checkIds(data, problems);
  checkEras(data, problems);
  checkRecipes(data, problems);
  checkTechnologies(data, problems);
  checkEffects(data, problems);
  for (const { id, places } of data.resources) {
    if (places.some(({ percent }) => percent > fx(100))) {
      problems.push(`resources[${id}] lies in more than 100% of a place`);
    }
  }
  const yields = new Map(data.resources.map((row) => [row.id, row.perWorkerPerDay]));
  for (const { id, comesWith } of data.resources) {
    if (comesWith === id) problems.push(`resources[${id}] comes with itself`);
    if (comesWith !== null && (yields.get(id) === null || yields.get(comesWith) === null)) {
      problems.push(`resources[${id}] comes with "${comesWith}", but one of them has no yield`);
    }
  }
  const lying = new Set<string>();
  for (const { id, size, resources } of data.deposits) {
    if (size.min > size.max) problems.push(`deposits[${id}].size has min above max`);
    for (const resource of resources) {
      if (lying.has(resource)) problems.push(`"${resource}" is in two kinds of deposit`);
      lying.add(resource);
    }
  }
}

function checkIds(data: GameData, problems: string[]): void {
  const { resources, goods, recipes, buildings, technologies } = data;
  const { effectTypes, deposits, knowledgeGoods, roles } = data;
  const sorted = {
    ...{ resources, goods, recipes, buildings, technologies },
    ...{ effectTypes, deposits, knowledgeGoods, roles },
  };
  for (const [table, rows] of Object.entries(sorted)) {
    rows.forEach(({ id }, index) => {
      const before = rows[index - 1];
      if (before && before.id === id) problems.push(`${table} has the id "${id}" twice`);
      else if (before && before.id > id) problems.push(`${table} is not sorted by id at "${id}"`);
    });
  }
  for (const [table, rows] of Object.entries({
    eras: data.eras,
    tools: data.tools,
    tiers: data.tiers,
  })) {
    const ids = rows.map(({ id }) => id);
    ids.forEach((id, index) => {
      if (ids.indexOf(id) !== index) problems.push(`${table} has the id "${id}" twice`);
    });
  }
  // Stores keep both, so an id must say which one it is.
  const resourceIds = new Set(resources.map(({ id }) => id));
  for (const { id } of goods) {
    if (resourceIds.has(id)) problems.push(`"${id}" is both a resource and a good`);
  }
}

function checkEras({ eras, technologies }: GameData, problems: string[]): void {
  if (eras.length === 0) problems.push('eras is empty');
  eras.forEach(({ id, order, signature }, index) => {
    if (order !== index) problems.push(`eras[${id}].order is ${order}, but it is number ${index}`);
    const found = technologies.filter((t) => t.era === id && t.signature).map((t) => t.id);
    const expected = index === 0 ? 0 : 1;
    if (found.length !== expected) {
      const names = found.length > 0 ? ` (${found.join(', ')})` : '';
      problems.push(
        `eras[${id}] must have ${expected ? 'one' : 'no'} signature technology, not ${found.length}${names}`,
      );
    } else if ((found[0] ?? null) !== signature) {
      problems.push(`eras[${id}].signature is "${signature}", but its technologies say otherwise`);
    }
  });
}

function checkRecipes({ goods, recipes, buildings }: GameData, problems: string[]): void {
  for (const { id } of goods) {
    const count = recipes.filter(({ makes }) => makes === id).length;
    if (count !== 1) problems.push(`goods[${id}] must have 1 recipe, not ${count}`);
  }
  const goodIds = new Set(goods.map(({ id }) => id));
  for (const { id, makes, building, ways } of recipes) {
    if (makes && !goodIds.has(makes)) problems.push(`recipes[${id}] makes "${makes}", not a good`);
    if (ways.length === 0) problems.push(`recipes[${id}] has no way to make it`);
    const inputs = ways.flatMap((way) => way.inputs);
    if (inputs.some((input) => input.goods.length === 0)) {
      problems.push(`recipes[${id}] has an input without goods`);
    }
    if (inputs.some((input) => input.goods.includes(makes))) {
      problems.push(`recipes[${id}] needs the good it makes`);
    }
    const place = buildings.find((row) => row.id === building);
    if (place && !place.recipes.includes(id)) {
      problems.push(`recipes[${id}] is made in ${building}, which does not list it`);
    }
  }
  for (const { id, recipes: made, costs } of buildings) {
    for (const name of made) {
      const recipe = recipes.find((row) => row.id === name);
      if (recipe && recipe.building !== id) {
        problems.push(`buildings[${id}] lists ${name}, which is made in ${recipe.building}`);
      }
    }
    if (costs.length === 0) problems.push(`buildings[${id}] has no cost`);
    if (costs.some(({ materials }) => materials.some((material) => material.goods.length === 0))) {
      problems.push(`buildings[${id}] has a cost without goods`);
    }
  }
}

function checkTechnologies({ eras, technologies }: GameData, problems: string[]): void {
  const byId = new Map(technologies.map((technology) => [technology.id, technology]));
  const order = (technology: Technology) => eras.findIndex(({ id }) => id === technology.era);
  for (const technology of technologies) {
    for (const id of technology.requires) {
      const required = byId.get(id);
      if (required && order(required) > order(technology)) {
        problems.push(`technologies[${technology.id}] requires ${id}, from a later era`);
      }
    }
  }
  const circle = findCircle(byId);
  if (circle) problems.push(`technologies require each other in a circle: ${circle.join(' → ')}`);
}

/** An effect says the same as its type, and as the rows that name its technology. */
function checkEffects(data: GameData, problems: string[]): void {
  const { recipes, buildings, resources, deposits } = data;
  const named = (rows: readonly { id: string; technology: string | null }[], by: string) =>
    rows.filter(({ technology }) => technology === by).map(({ id }) => id);
  for (const { id, effects, effectTypes, offered } of data.technologies) {
    const unlocks = (effect: Effect): [told: string[], real: string[]] | undefined => {
      if (effect.type === 'recipe') return [effect.recipes, named(recipes, id)];
      if (effect.type === 'building') {
        return [effect.buildings, named(buildings, id)];
      }
      if (effect.type === 'land') return [effect.resources, named(resources, id)];
      if (effect.type !== 'reveal') return undefined;
      const shown = deposits.filter(({ revealedBy }) => revealedBy === id);
      return [effect.deposits, shown.map((row) => row.id)];
    };
    const types = effects.map(({ type }) => type);
    if (types.length > 0 && types.join() !== effectTypes.join()) {
      problems.push(`technologies[${id}].effects are ${types.join(', ')}, not its effect types`);
    }
    if (offered && types.length === 0) {
      problems.push(`technologies[${id}] is offered, but has no effects`);
    }
    for (const effect of effects) {
      const [told, real] = unlocks(effect) ?? [[], []];
      if ([...told].sort().join() !== [...real].sort().join()) {
        problems.push(
          `technologies[${id}] unlocks ${told.join(', ') || 'nothing'} as ${effect.type}, but the tables say ${real.join(', ') || 'nothing'}`,
        );
      }
    }
  }
}

/** The first group of technologies that can never be researched, because each waits for the next. */
function findCircle(byId: ReadonlyMap<string, Technology>): string[] | undefined {
  const finished = new Set<string>();
  const path: string[] = [];
  const visit = (id: string): string[] | undefined => {
    const start = path.indexOf(id);
    if (start >= 0) return [...path.slice(start), id];
    if (finished.has(id)) return undefined;
    path.push(id);
    for (const required of byId.get(id)?.requires ?? []) {
      const circle = visit(required);
      if (circle) return circle;
    }
    path.pop();
    finished.add(id);
    return undefined;
  };
  for (const id of byId.keys()) {
    const circle = visit(id);
    if (circle) return circle;
  }
  return undefined;
}
