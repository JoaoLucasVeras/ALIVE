import type { GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, mul, SCALE, sub } from '../fx.ts';
import { roomFor } from '../population.ts';
import type { Look } from './look.ts';
import type { GoalName, Reason } from './reason.ts';
import type { Steps, Supplies } from './supplies.ts';
import { timesInto, together } from './supplies.ts';
import { foodDaysOf, USUAL_FOOD_DAYS } from './way-of-life.ts';

/** How much an area counts, by its priority. */
export const AREA_WEIGHT = { low: fx(0.5), normal: fx(1), high: fx(2) } as const;
/** People always care about the basics as much as about an area that is High. */
const BASICS_WEIGHT = fx(2);
/** Work that was begun is not given up for something that is only a little better. */
const KEEP_GOING = fx(1.25);
/** A basic that runs out within this many days is in danger. */
export const DANGER_DAYS = 5;
/** Days in which people want to have filled a store. */
const FILL_DAYS = 5;
/** How much something is needed that cannot be counted. */
const SOME = fx(0.3);
const CLEAR = fx(0.6);
const STRONG = fx(1);

/** Something worth having, and how much. The work for it is found when its turn comes. */
export interface Goal extends Pick<Reason, 'cause' | 'need' | 'score' | 'days'> {
  goal: GoalName;
  /** Food to gather today beyond the meals. Only for the goal of food. */
  food: Fx;
  steps: (supplies: Supplies) => Steps;
}

const clamp = (need: Fx): Fx => max(fx(0), need > fx(1) ? fx(1) : need);
/** How far something is below its target. */
const lacking = (there: Fx, target: Fx): Fx =>
  target > 0 ? clamp(sub(fx(1), div(there, target))) : fx(0);

/** What a place wants today, each goal once, in the order of `GOALS`. */
export function goalsOf(look: Look, supplies: Supplies, data: GameData): Goal[] {
  return [
    foodGoal(look),
    ...farmsGoal(look, data),
    homesGoal(look, data),
    ...toolsGoal(look, supplies, data),
    storageGoal(look),
    ...roadGoal(look, data),
    ...learningGoal(look, data),
  ].filter(({ need }) => need > 0);
}

function weigh(need: Fx, danger: boolean, begun: boolean): Pick<Goal, 'need' | 'score'> {
  const sure = danger ? fx(1) : need;
  const score = mul(sure, BASICS_WEIGHT);
  return { need: sure, score: begun ? mul(score, KEEP_GOING) : score };
}

const isBegun = ({ home }: Look, building: string): boolean =>
  home.sites.some((site) => site.building === building && site.work > 0);

/** Food is in danger when it runs out within a few days if everybody goes on as today. */
export function foodInDanger({ food }: Look): boolean {
  const change = sub(food.coming, add(food.eaten, food.spoiled));
  return change < 0 && add(food.held, mul(change, fx(DANGER_DAYS))) < 0;
}

/** Days of food to keep: as the way of life has it, or what it takes to become larger. */
function foodDaysWanted({ habits, foodToGrow }: Look): Fx {
  // One day more, for what is eaten and goes bad before anybody counts.
  return max(foodDaysOf(habits), foodToGrow > 0 ? fx(foodToGrow + 1) : fx(0));
}

function foodGoal(look: Look): Goal {
  const { eaten, held } = look.food;
  const { hardTime } = look;
  // They see it coming, and want to have what the land will not give.
  const ahead = hardTime?.until ? mul(fx(hardTime.lasts), hardTime.loses) : fx(0);
  const danger = foodInDanger(look);
  const usual = foodDaysWanted(look);
  const wanted = add(usual, ahead);
  const target = mul(eaten, danger ? fx(DANGER_DAYS) : wanted);
  const days = eaten > 0 ? div(held, eaten) : fx(0);
  // People who lived in the usual way would stop here, and these go on.
  const saving = days >= USUAL_FOOD_DAYS && foodDaysOf(look.habits) > USUAL_FOOD_DAYS;
  const growing = usual > foodDaysOf(look.habits) && days >= foodDaysOf(look.habits);
  return {
    goal: 'food',
    cause: danger ? 'danger' : growing ? 'growing' : saving ? 'way of life' : 'need',
    ...weigh(lacking(held, target), danger, false),
    days,
    food: div(max(fx(0), sub(target, held)), fx(hardTime?.until || FILL_DAYS)),
    steps: () => together([]),
  };
}

/** Farms to feed everybody, once people know how, and where there is land for them. */
function farmsGoal({ home, food, farming }: Look, data: GameData): Goal[] {
  if (farming === 0) return [];
  const each = mul(farming, fx(data.defaults.crafting.workersPerBuilding));
  const wanted = timesInto(food.eaten, each);
  const there = home.buildings.filter((id) => id === 'farm').length;
  const missing = Math.max(0, wanted - there);
  const begun = home.sites.some(({ building, work }) => building === 'farm' && work > 0);
  return [
    {
      goal: 'farms',
      cause: 'need',
      ...weigh(missing > 0 ? CLEAR : fx(0), false, begun),
      days: null,
      food: fx(0),
      steps: (supplies) => together(Array.from({ length: missing }, () => supplies.build('farm'))),
    },
  ];
}

/** A road to another place of theirs, so that both share what they have. */
function roadGoal(look: Look, data: GameData): Goal[] {
  const { road } = look.home;
  if (!road) return [];
  const { stonePerRegion } = data.defaults.roads;
  const toPay = road.way.length - 1 - road.laid - (road.work > 0 ? 1 : 0);
  return [
    {
      goal: 'road',
      cause: 'need',
      need: CLEAR,
      score: mul(CLEAR, AREA_WEIGHT[look.expansion]),
      days: null,
      food: fx(0),
      steps: (supplies) => {
        const steps = supplies.obtain({ goods: ['stone'], qty: mul(stonePerRegion, fx(toPay)) });
        // They begin as soon as there is stone for the first region.
        if (road.work > 0 || look.held('stone') >= stonePerRegion) {
          const most = data.defaults.construction.buildersPerBuilding;
          steps.tasks.unshift({ job: { kind: 'road' }, most });
        }
        return steps;
      },
    },
  ];
}

/** The goods for what people want to learn next. It is clearly needed once learning stands still. */
function learningGoal(look: Look, data: GameData): Goal[] {
  const technology = data.technologies.find(({ id }) => id === look.research?.next);
  if (!technology) return [];
  const need = look.research?.technology ? SOME : CLEAR;
  return [
    {
      goal: 'learning',
      cause: 'need',
      need,
      score: mul(need, AREA_WEIGHT[look.technology]),
      days: null,
      food: fx(0),
      steps: (supplies) =>
        together(technology.needs.map(({ good, qty }) => supplies.obtain({ goods: [good], qty }))),
    },
  ];
}

/** Room for the children of one season, and always for one more family. */
function homesGoal(look: Look, data: GameData): Goal {
  const { home } = look;
  const { peoplePerHouse, growthPercentPerDay, growthByFoodGroups } = data.defaults.people;
  const room = roomFor(home, data);
  const faster = growthByFoodGroups[home.foodGroups.length - 1] ?? fx(1);
  const perDay = div(mul(mul(home.people, growthPercentPerDay), faster), fx(100));
  const born = mul(perDay, fx(data.defaults.time.daysPerSeason));
  const wanted = max(born, fx(peoplePerHouse));
  const free = max(fx(0), sub(room, home.people));
  const danger = home.people > room;
  const missing = sub(wanted, sub(room, home.people));
  const houses = missing > 0 ? Math.trunc((missing - 1) / (peoplePerHouse * SCALE)) + 1 : 0;
  return {
    goal: 'homes',
    cause: danger ? 'danger' : 'need',
    ...weigh(houses > 0 ? lacking(free, wanted) : fx(0), danger, isBegun(look, 'house')),
    days: null,
    food: fx(0),
    steps: (supplies) => together(Array.from({ length: houses }, () => supplies.build('house'))),
  };
}

/** The best tools that people can make from beginning to end, for everybody and a season ahead. */
function toolsGoal(look: Look, supplies: Supplies, data: GameData): Goal[] {
  const { home, held, workers } = look;
  const { tools, recipes, defaults } = data;
  const tiers = [...tools].sort((a, b) => b.workMultiplier - a.workMultiplier);
  const best = tiers.find(({ good }) => good !== null && supplies.canGet(good));
  if (!best || best.good === null || best.lifetimeDays === null || workers === 0) return [];
  const perDay = (lifetime: Fx): Fx => div(fx(workers), lifetime);
  const days = tiers.reduce((sum, { good, lifetimeDays }) => {
    if (good === null || lifetimeDays === null) return sum;
    return add(sum, div(mul(held(good), lifetimeDays), fx(workers)));
  }, fx(0));
  const recipe = recipes.find(({ makes }) => makes === best.good);
  const hasShop = recipe !== undefined && home.buildings.includes(recipe.building);
  // Who never had tools cannot run out of them.
  const danger = days < fx(DANGER_DAYS) && (days > 0 || hasShop);
  const begun =
    (recipe !== undefined && isBegun(look, recipe.building)) ||
    home.making.some((row) => row.recipe === recipe?.id && row.work > 0);
  const season = fx(defaults.time.daysPerSeason);
  const good = best.good;
  const missing = mul(perDay(best.lifetimeDays), max(fx(0), sub(season, days)));
  const whole = fx(Math.trunc((missing + SCALE - 1) / SCALE));
  return [
    {
      goal: 'tools',
      cause: danger ? 'danger' : 'need',
      ...weigh(lacking(days, season), danger, begun),
      days,
      food: fx(0),
      // `obtain` would count the tools that are there, and they are counted already.
      steps: (own) => own.obtain({ goods: [good], qty: add(whole, held(good)) }),
    },
  ];
}

/** Room for the food that people want to keep. The first storehouse is also on the way to a village. */
function storageGoal(look: Look): Goal {
  const { home, food, held, room } = look;
  const wanted = mul(food.eaten, foodDaysWanted(look));
  const fits = food.sources.reduce((sum, { resource }) => add(sum, room(resource.id)), fx(0));
  const isFull = food.sources.some(({ resource: { id } }) => held(id) >= mul(room(id), fx(0.85)));
  const first = !home.buildings.includes('storehouse');
  const planned = home.sites.some(({ building }) => building === 'storehouse');
  let need = first || planned ? SOME : fx(0);
  if (isFull && food.held < wanted) need = CLEAR;
  if (wanted > fits && food.sources.length > 0) need = STRONG;
  return {
    goal: 'storage',
    cause: 'need',
    ...weigh(need, false, isBegun(look, 'storehouse')),
    days: null,
    food: fx(0),
    steps: (supplies) => supplies.build('storehouse'),
  };
}
