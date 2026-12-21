import type { GameData } from '@alive/data';
import type { Fx } from '@alive/sim';
import { fx } from '@alive/sim';

/** The design data with every good as a number, the way a fast simulation would read it. */
export interface Catalogue {
  goods: string[];
  foods: number[];
  /** Thousandths lost each day, by good. */
  spoils: Fx[];
  tools: number[];
  recipes: CompiledRecipe[];
  /** Recipes that make a good, by good. */
  makers: CompiledRecipe[][];
  /** Recipes of each building. */
  buildings: CompiledRecipe[][];
  technologies: { requires: number[]; needs: { good: number; qty: Fx }[]; research: Fx }[];
  /** Goods found on each kind of land. */
  found: Record<Terrain, number[]>;
}

export interface CompiledRecipe {
  id: number;
  makes: number;
  qty: Fx;
  ways: { anyOf: number[]; qty: Fx }[][];
}

export const TERRAINS = [
  'water',
  'plains',
  'forest',
  'hills',
  'mountain',
  'wetland',
  'desert',
  'tundra',
] as const;
export type Terrain = (typeof TERRAINS)[number];

const FOUND: Record<Terrain, string[]> = {
  water: ['fish'],
  plains: ['wild_grain', 'berries', 'game'],
  forest: ['wood', 'game', 'berries'],
  hills: ['stone', 'copper_ore', 'wood'],
  mountain: ['stone', 'iron_ore'],
  wetland: ['reeds', 'clay', 'fish'],
  desert: ['sand', 'salt'],
  tundra: ['game', 'stone'],
};

export function compile(data: GameData): Catalogue {
  const storables = [...data.resources, ...data.goods];
  const goods = storables.map((item) => item.id).sort();
  const at = (id: string): number => goods.indexOf(id);
  const recipes = data.recipes.map((recipe, id) => ({
    id,
    makes: at(recipe.makes),
    qty: recipe.qty,
    ways: recipe.ways.map((way) =>
      way.inputs.map((input) => ({ anyOf: input.goods.map(at), qty: input.qty })),
    ),
  }));
  const spoils = goods.map(() => fx(0));
  for (const item of storables) {
    spoils[at(item.id)] = ((item.spoilsPercentPerDay ?? 0) / 100) as Fx;
  }
  const found = {} as Record<Terrain, number[]>;
  for (const terrain of TERRAINS) found[terrain] = FOUND[terrain].map(at).filter((id) => id >= 0);
  return {
    goods,
    foods: storables.filter((item) => item.food).map((item) => at(item.id)),
    spoils: spoils.map((value) => Math.round(value) as Fx),
    tools: data.tools.flatMap((tool) => (tool.good ? [at(tool.good)] : [])),
    recipes,
    makers: goods.map((_, good) => recipes.filter((recipe) => recipe.makes === good)),
    buildings: data.buildings.map((building) =>
      building.recipes.flatMap((id) => {
        const index = data.recipes.findIndex((recipe) => recipe.id === id);
        return recipes[index] ? [recipes[index]] : [];
      }),
    ),
    technologies: data.technologies.map((technology) => ({
      requires: technology.requires.map((id) =>
        data.technologies.findIndex((other) => other.id === id),
      ),
      needs: technology.needs.map((need) => ({ good: at(need.good), qty: need.qty })),
      research: technology.research,
    })),
    found,
  };
}
