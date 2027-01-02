import type { Effect, GameData, Temperature, Terrain } from '@alive/data';
import type { Fx } from './fx.ts';
import { fx, mul } from './fx.ts';
import type { World } from './world.ts';

/** What everything a people knows does together. 1 and empty lists are a people that knows nothing. */
export interface Knowledge {
  /** How many times the usual amount of a resource the same work brings. What is missing is 1. */
  yields: ReadonlyMap<string, Fx>;
  foodRoom: Fx;
  /** What is left of the food that goes bad. */
  spoilage: Fx;
  research: Fx;
  /** How fast it learns from others. */
  teaching: Fx;
  recipes: ReadonlySet<string>;
  buildings: ReadonlySet<string>;
  /** Hidden deposits that it sees. */
  deposits: ReadonlySet<string>;
  /** Resources that cannot be gathered without knowing how. */
  resources: ReadonlySet<string>;
  /** Climates it can settle besides the usual ones. */
  temperatures: ReadonlySet<Temperature>;
  /** Ground that it can clear for farms. */
  clears: ReadonlySet<Terrain>;
  /** Farming does not tire the soil. */
  steadySoil: boolean;
  /** What recipes still need of their materials, speed on roads, growth of the people, and influence. */
  inputs: Fx;
  roads: Fx;
  growth: Fx;
  influence: Fx;
  victory: boolean;
}

type Change = { -readonly [K in keyof Knowledge]: Knowledge[K] };
type Handlers = {
  [T in Effect['type']]: (now: Change, effect: Extract<Effect, { type: T }>) => void;
};

const joined = <T>(all: ReadonlySet<T>, more: readonly T[]): ReadonlySet<T> =>
  new Set([...all, ...more]);

/** One for each type of effect, so a new technology needs no code of its own. */
const HANDLERS: Handlers = {
  yield: (now, { resources, multiplier }) => {
    const yields = new Map(now.yields);
    for (const id of resources) yields.set(id, mul(yields.get(id) ?? fx(1), multiplier));
    now.yields = yields;
  },
  recipe: (now, { recipes }) => void (now.recipes = joined(now.recipes, recipes)),
  building: (now, { buildings }) => void (now.buildings = joined(now.buildings, buildings)),
  reveal: (now, { deposits }) => void (now.deposits = joined(now.deposits, deposits)),
  land: (now, { resources, temperatures }) => {
    now.resources = joined(now.resources, resources);
    now.temperatures = joined(now.temperatures, temperatures);
  },
  storage: (now, { foodRoomMultiplier, spoilageMultiplier }) => {
    now.foodRoom = mul(now.foodRoom, foodRoomMultiplier);
    now.spoilage = mul(now.spoilage, spoilageMultiplier);
  },
  learn: (now, { researchMultiplier, teachingMultiplier }) => {
    now.research = mul(now.research, researchMultiplier);
    now.teaching = mul(now.teaching, teachingMultiplier);
  },
  environment: (now, { steadySoil, clears }) => {
    now.steadySoil ||= steadySoil;
    now.clears = joined(now.clears, clears);
  },
  fewer: (now, { multiplier }) => void (now.inputs = mul(now.inputs, multiplier)),
  move: (now, { multiplier }) => void (now.roads = mul(now.roads, multiplier)),
  growth: (now, { multiplier }) => void (now.growth = mul(now.growth, multiplier)),
  influence: (now, { multiplier }) => void (now.influence = mul(now.influence, multiplier)),
  victory: (now) => void (now.victory = true),
};

const apply = <T extends Effect['type']>(now: Change, effect: Extract<Effect, { type: T }>): void =>
  (HANDLERS[effect.type as T] as Handlers[T])(now, effect);

/** Adds up what these technologies do. */
export function knowledgeOf(
  known: readonly string[],
  { technologies }: Pick<GameData, 'technologies'>,
): Knowledge {
  const now: Change = {
    yields: new Map(),
    ...{ foodRoom: fx(1), spoilage: fx(1), research: fx(1), teaching: fx(1) },
    ...{ recipes: new Set(), buildings: new Set(), deposits: new Set(), resources: new Set() },
    ...{ temperatures: new Set(), clears: new Set(), steadySoil: false },
    ...{ inputs: fx(1), roads: fx(1), growth: fx(1), influence: fx(1), victory: false },
  };
  // In the order of the data, so that it never matters what was learned first.
  for (const { id, effects } of technologies) {
    if (known.includes(id)) for (const effect of effects) apply(now, effect);
  }
  return now;
}

/** What the people of a place know. Independent peoples, without a number, know nothing yet. */
export function knowledgeIn(
  { civilisations }: Pick<World, 'civilisations'>,
  civ: number | null | undefined,
  data: Pick<GameData, 'technologies'>,
): Knowledge {
  return knowledgeOf(civilisations.find(({ id }) => id === civ)?.technologies ?? [], data);
}
