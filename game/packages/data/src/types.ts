import type { Fx } from './fx.ts';
import type { Temperature, Terrain, Waterside } from './ground.ts';

/**
 * The design data as the game uses it, one type per table of `game_data.json`.
 *
 * `Fx` values are fixed point, in thousandths. A plain `number` is a whole count, such as days
 * in a year. Fields named `...Percent...` hold percentages: 0.5% is `fx(0.5)`. `null` means there
 * is none, or, where the comment says so, that the design has not decided it yet.
 *
 * Tables are sorted by id. `eras`, `tools` and `tiers` are in the order the player meets them.
 */
export interface GameData {
  schemaVersion: number;
  eras: Era[];
  resources: Resource[];
  goods: Good[];
  recipes: Recipe[];
  buildings: Building[];
  technologies: Technology[];
  effectTypes: EffectType[];
  deposits: Deposit[];
  tools: ToolTier[];
  knowledgeGoods: KnowledgeGood[];
  /** Camp first. A city joins with the step that builds landmarks. */
  tiers: TierRow[];
  roles: Role[];
  defaults: Defaults;
}

export const RESOURCE_GROUPS = ['food', 'fuel', 'luxury', 'material'] as const;
export const FOOD_GROUPS = ['staple', 'protein', 'extras'] as const;
export const BRANCHES = ['land', 'craft', 'society'] as const;
export type ResourceGroup = (typeof RESOURCE_GROUPS)[number];
export type FoodGroup = (typeof FOOD_GROUPS)[number];
export type Branch = (typeof BRANCHES)[number];

export interface Era {
  id: string;
  name: string;
  /** 0 for the first era. */
  order: number;
  /** The technology that opens this era. The first era has none. */
  signature: string | null;
  /** Research for a technology in the era's first column. */
  researchCost: Fx;
  /** How much of each needed good a technology uses up. */
  neededGoodQty: Fx;
  /** Days for one batch of a recipe. Null: not decided. */
  batchDays: Fx | null;
}

/** What gathered resources and made goods have in common. Both are kept in stores. */
interface Storable {
  id: string;
  name: string;
  /** The food group, if people eat it. Null for canned food too: its group is not decided. */
  food: FoodGroup | null;
  /** Null if it does not spoil, or, for a food, if the rate is not decided. */
  spoilsPercentPerDay: Fx | null;
}

/** Something gathered from the land. */
export interface Resource extends Storable {
  group: ResourceGroup;
  /** Where it is found, in words. */
  found: string;
  /** The technology that makes it available. Null: from the start. */
  technology: string | null;
  /** Gathered by one worker in a day, before tools. Null: not decided. */
  perWorkerPerDay: Fx | null;
  /**
   * The resource whose gatherers also bring this home, in the proportion of the two yields. Null for
   * what is only gathered for itself.
   */
  comesWith: string | null;
  /**
   * The building people raise it in, such as grain on a farm, and the ground that the building needs.
   * Null for what is found.
   */
  raisedIn: { building: string; ground: Terrain[] } | null;
  /** Where a new map has it. The first kind of place that fits counts. Empty: made by people. */
  places: ResourcePlace[];
}

/** One kind of place where a resource lies. A region must fit everything that is not null. */
export interface ResourcePlace {
  /** Of the regions that fit, the part that has the resource. */
  percent: Fx;
  /** The main ground of the region is one of these. */
  ground: Terrain[] | null;
  /** A small patch of that ground is enough. */
  patches: boolean;
  temperatures: Temperature[] | null;
  /** It touches one of these. */
  beside: Waterside[] | null;
  /** Two regions with it are at least this many steps from each other. 0: may be neighbours. */
  apart: number;
  /** Only on the land across the ocean. */
  overseas: boolean;
}

/** Something made in a building. */
export interface Good extends Storable {
  purpose: string;
}

/** An amount of any one of these resources or goods, or a mix of them. */
export interface Ingredient {
  goods: string[];
  qty: Fx;
}

export interface RecipeInput extends Ingredient {
  /** Wears out slowly instead of being used up in one batch. */
  wears: boolean;
}

/** One way to make a batch. */
export interface RecipeWay {
  /** This way also needs a technology. */
  technology: string | null;
  inputs: RecipeInput[];
}

export interface Recipe {
  id: string;
  makes: string;
  /** Made per batch. */
  qty: Fx;
  building: string;
  technology: string;
  /** Can also be made without the building, in `byHandTimeMultiplier` times the days. */
  byHand: boolean;
  ways: RecipeWay[];
}

export interface Building {
  id: string;
  name: string;
  era: string;
  /** The technology that unlocks it. Null: from the start. */
  technology: string | null;
  /** What it costs. The last entry whose era has been reached counts. */
  costs: { fromEra: string; materials: Ingredient[] }[];
  /** Days of one person's work to build it, before tools. */
  days: Fx;
  /** Workers needed to run it. Null: not decided. */
  workers: number | null;
  recipes: string[];
}

export interface Technology {
  id: string;
  name: string;
  era: string;
  branch: Branch;
  /** Opens its era. */
  signature: boolean;
  requires: string[];
  research: Fx;
  /** Used up from the stores. */
  needs: { good: string; qty: Fx }[];
  /** A region the civilisation must hold. */
  needsRegion: { continent: 'another'; climate: 'warm' | null } | null;
  effectTypes: string[];
  /** What it does, in words. */
  effect: string;
  /** The same in numbers, one for each effect type. Empty until the step that builds it. */
  effects: Effect[];
  /** Whether people can learn it yet. Nobody learns something that does nothing. */
  offered: boolean;
}

/** What a technology does. Multipliers of 1 change nothing. */
export type Effect =
  /** More of these resources for the same work. */
  | { type: 'yield'; resources: string[]; multiplier: Fx }
  /** The rows of the other tables that name this technology. The loader checks that they agree. */
  | { type: 'recipe'; recipes: string[] }
  | { type: 'building'; buildings: string[] }
  | { type: 'reveal'; deposits: string[] }
  /** New things to gather, and climates where people can settle. */
  | { type: 'land'; resources: string[]; temperatures: Temperature[] }
  | { type: 'storage'; foodRoomMultiplier: Fx; spoilageMultiplier: Fx }
  | { type: 'learn'; researchMultiplier: Fx; teachingMultiplier: Fx }
  /** Soil that farming does not tire, and ground that can be cleared for farms. */
  | { type: 'environment'; steadySoil: boolean; clears: Terrain[] }
  /** Recipe inputs, speed on roads, growth of a people, and influence. */
  | { type: 'fewer' | 'move' | 'growth' | 'influence'; multiplier: Fx }
  | { type: 'victory' };
export const EFFECTS = [
  ...([
    'building',
    'environment',
    'fewer',
    'growth',
    'influence',
    'land',
    'learn',
    'move',
  ] as const),
  ...(['recipe', 'reveal', 'storage', 'victory', 'yield'] as const),
] as const satisfies readonly Effect['type'][];

export interface EffectType {
  id: string;
  name: string;
}

export interface Deposit {
  id: string;
  name: string;
  resources: string[];
  /** Regrown per day, as a share of its size. 0: never. */
  regrowsPercentPerDay: Fx;
  /** How much one region holds when nobody has used it. */
  size: { min: Fx; max: Fx };
  /** The technology that shows it on the map. Null: everybody sees it from the start. */
  revealedBy: string | null;
}

export interface ToolTier {
  id: string;
  /** Null for working without tools. */
  good: string | null;
  workMultiplier: Fx;
  /** Null for working without tools. */
  lifetimeDays: Fx | null;
}

/** A good that a research building turns into research. The id is the good's. */
export interface KnowledgeGood {
  id: string;
  researchPerDay: Fx;
}

/** What a place needs to grow into a tier, and what it has from then on. */
export interface TierRow {
  id: string;
  name: string;
  people: number;
  /** How many regions it can cover at most. */
  regions: number;
  /** How many regions around those it covers it claims, from the tribe on. */
  claimReach: number;
  buildings: string[];
  /** Days that the food in store has to last. 0: does not matter. */
  foodDays: number;
  /** Regions beside it that its people hold. */
  besideOwned: number;
  /** It takes a technology of this era or a later one. */
  era: string | null;
  roles: number;
}

/** What a place can be good at. Multipliers of 1 change nothing. */
export interface Role {
  id: string;
  name: string;
  /** Its people bring home more of these resources, by `work`. */
  gathers: string[];
  work: Fx;
  building: Fx;
  growth: Fx;
  research: Fx;
  /** How much each kind of ground near a place speaks for the role, next to the other roles. */
  land: { terrain: Terrain; counts: Fx }[];
  /** The same for regions with a river. */
  rivers: Fx;
  /** Without knowing this, no place takes the role. */
  technology: string | null;
}

export interface FoodSetting {
  id: string;
  foodPerDay: Fx;
  foodWorkMultiplier: Fx;
}

/** Days count from the first day of a year, which is 0. */
export interface DisasterRules {
  /** How much of the land that it can hit it hits in a year. */
  percentPerYear: Fx;
  /** How many regions one of them covers. */
  regions: number;
  /** It strikes on a day from the first to the last. */
  firstDay: number;
  lastDay: number;
  /** How many days it lasts. */
  days: number;
  /** What is left of the food its land gives. */
  foodMultiplier: Fx;
}

export interface Defaults {
  time: {
    secondsPerDay: number;
    daysPerSeason: number;
    daysPerYear: number;
    speeds: { slow: Fx; normal: Fx; fast: Fx };
  };
  people: {
    foodPerDay: Fx;
    /** How many times the usual amount all food work brings in. */
    foodWorkMultiplier: Fx;
    workersPercent: Fx;
    peoplePerHouse: number;
    /** Room in the tents a camp begins with. */
    peopleInTents: number;
    growthPercentPerDay: Fx;
    /** For eating from 1, 2 and 3 food groups. */
    growthByFoodGroups: Fx[];
    hungryDaysBeforeLoss: number;
    hungerLossPercentPerDay: Fx;
  };
  /** Ways to balance food, to compare by playing. `people` has the first. One of them will stay. */
  foodSettings: FoodSetting[];
  /** What is left in the last season of the year, 1 for all of it. */
  winter: { plantFoodMultiplier: Fx; animalFoodMultiplier: Fx; regrowthMultiplier: Fx };
  storage: {
    storehouseHoldsOfEachGood: Fx;
    /** What a place without a storehouse can keep. */
    placeHoldsOfEachGood: Fx;
  };
  /** Lost on a day of farming, and won back on a day of rest. */
  farmland: { fertilityLossPercentPerDay: Fx; fertilityRestPercentPerDay: Fx };
  disasters: {
    /** Years at the start of a game without any. */
    quietYears: number;
    /** Land that was hit is left alone for so many years. */
    restYears: number;
    /** People see it coming so many days before. */
    warningDays: number;
    drought: DisasterRules;
    flood: DisasterRules;
    /** What the soil is worth once the water is gone, and the days until it is as before. */
    floodSoil: { fertility: Fx; days: number };
  };
  crafting: {
    /** How many people can work in one building at the same time. */
    workersPerBuilding: number;
    byHandTimeMultiplier: Fx;
    /** Workers in mills on water, and in mines and mills with steam. */
    halvedWorkersMultiplier: Fx;
    guildInputsMultiplier: Fx;
    factory: { batchDays: Fx; batchesPerMachine: number; coalPerBatch: Fx };
  };
  /** How many people can build one building at the same time. */
  construction: { buildersPerBuilding: number };
  research: {
    perPersonPerDay: Fx;
    knowledgeGoodsPerDay: Fx;
    /** For a technology that a neighbour teaches. */
    taughtCostMultiplier: Fx;
    /** Technologies of one era that make the next era's signature technology available. */
    signatureAfterTechnologies: number;
  };
  roads: {
    stonePerRegion: Fx;
    pavedCutStonePerRegion: Fx;
    /** Days of one person's work. */
    workPerRegion: Fx;
    /** People lay a road to a new place once its food lasts so many days. */
    foodDaysFirst: number;
  };
  /** How many steps over land people go to gather, from the regions their place covers. */
  gathering: { regionsAround: number };
  /** How land around the places of a tribe becomes its own. A claim grows every day until it is full. */
  claims: {
    full: Fx;
    perDay: Fx;
    /** Where its people gather or farm. */
    workedPerDay: Fx;
    /** How much faster it grows toward where the player ordered. */
    orderedMultiplier: Fx;
  };
  /** How a place takes one more region (docs/SETTLEMENT_DESIGN.md). */
  spreading: {
    peoplePerRegion: number;
    /** How long it takes to cover one more. */
    days: number;
    /** No region of a place is further from its first one. */
    regionsFromCentre: number;
    /** What is left of the growth of a place with more people than room and nowhere to go. */
    crowdedGrowthMultiplier: Fx;
    /** What is left of the fields and the forest that a place covers. */
    coveredLandMultiplier: Fx;
    /** What speaks for a region. `stepOut` and `worked` speak against it. */
    points: {
      /** Ground that is not here has none. */
      ground: { terrain: Terrain; points: number }[];
      /** A river or the coast. */
      water: number;
      /** For each region of the place that it touches. */
      touching: number;
      /** It lies where the player ordered the place to grow. */
      ordered: number;
      /** For each step further out than the regions around the first one. */
      stepOut: number;
      /** People farm it or cut wood there. */
      worked: number;
    };
  };
  /** How many regions around it a people sees from each of these. */
  sight: { ownedRegion: number; settlement: number; scout: number };
  /** How people explore. One scout of a people is out at a time. */
  scouts: {
    /** How long it takes to walk into a region, and into one that is mostly mountains. */
    daysPerRegion: number;
    daysPerMountain: number;
    /** A scout is home again within so many days. */
    tripDays: number;
    /** The first day on which one may leave. */
    firstDay: number;
    /** A smaller place sends nobody. */
    peopleAtHome: number;
    /** From the day one sets off to the day the next one may, by the Exploration priority. On Low nobody goes. */
    everyDays: { normal: number; high: number };
  };
  /** Who leaves to found a new place. They walk as fast as scouts. */
  settlers: {
    people: number;
    /** With Expansion on High they leave as soon as so many stay behind. */
    peopleAtHome: number;
    /** At least so far from the centre of every other place of their people. */
    regionsApart: number;
    /** The longest way they take, in days. */
    mostDays: number;
    /** From the day some leave to the day the next may. */
    everyDays: number;
    /** They carry food for the way, and for so many days more. */
    foodDays: number;
    /** Land where people can gather at least so many kinds of food has enough of it. */
    foodKinds: number;
    /** What a region is worth, and what each region further away takes off. */
    points: { food: number; wood: number; water: number; ordered: number; farther: number };
  };
  places: {
    /** How many places each stage of a people holds well. */
    heldWell: Record<'band' | 'tribe' | 'chiefdom' | 'kingdom' | 'empire', number>;
    /** How fast the places beyond that grow. */
    farGrowthMultiplier: Fx;
  };
  landmarksPerCity: number;
  /** How long it takes until a place has given up one role for another. */
  roleChangeDays: number;
}
