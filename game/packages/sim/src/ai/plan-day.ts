import type { FoodGroup, GameData } from '@alive/data';
import type { Fx } from '../fx.ts';
import { add, div, fx, max, mul, SCALE, sub } from '../fx.ts';
import type { Civilisation } from '../civilisation.ts';
import type { WorkPlan } from '../jobs.ts';
import { shareWorkers } from '../jobs.ts';
import type { Settlement } from '../settlement.ts';
import { planBuilding } from '../construction.ts';
import { beginLearning, canPayFor } from '../research.ts';
import { planRoads } from '../road-plan.ts';
import { openStore } from '../storage.ts';
import type { Row, World } from '../world.ts';
import { exploreFarther } from './exploring.ts';
import { foundFarther } from './founding.ts';
import type { Goal } from './goals.ts';
import { foodInDanger, goalsOf } from './goals.ts';
import { nextToLearn } from './learning.ts';
import type { Look, Source } from './look.ts';
import { look } from './look.ts';
import type { Reason } from './reason.ts';
import type { Steps } from './supplies.ts';
import { Supplies } from './supplies.ts';
import { foodDaysOf, gatherersOf, settleIn } from './way-of-life.ts';
import { WorkDay } from './work-day.ts';

/** People do one more thing at a time for so many free workers. */
const WORKERS_PER_GOAL = 10;
/** Materials that people fetch when nothing else is needed. */
const MATERIALS = ['stone', 'wood'] as const;
/** More food than anybody can gather in a day. */
const PLENTY = fx(1_000_000);

/**
 * One people thinks about its day (docs/AI_DESIGN.md). Every place of it decides who works where and
 * what to build, and keeps the reason of each choice. The places of a people plan one after another.
 */
export function planDay(world: World, { id }: Row, data: GameData): void {
  const people = world.civilisations[id];
  if (!people) return;
  settleIn(people.habits, people.wayOfLife, data);
  exploreFarther(world, people, data);
  foundFarther(world, people, data);
  planRoads(world, id, data);
  for (const home of world.settlements) {
    if (home.civ !== id) continue;
    // Who works needs somewhere to bring it.
    if (home.store === null) openStore(world, home);
    planPlace(look(world, people, home, data), data);
    learnSomething(world, people, home, data);
  }
}

/** A goal on its way through the day. */
interface Planned {
  goal: Goal;
  steps: Steps;
  reason: Reason;
}

function planPlace(here: Look, data: GameData): void {
  const { home, research } = here;
  if (research) research.next = nextToLearn(here, data);
  const { plan, reasons, buildings } = draft(here, data);
  const learning = reasons.find(({ goal }) => goal === 'learning');
  if (learning && learning.workers > 0 && here.technology === 'high') {
    // The same day with this area at Normal. Only if less is done then, the priority is the reason.
    const usual = draft({ ...here, technology: 'normal' }, data).reasons;
    const before = usual.find(({ goal }) => goal === 'learning')?.workers ?? 0;
    if (learning.workers > before) learning.cause = 'priority';
  }
  home.plan = plan;
  home.reasons = reasons;
  listBuildings(home, buildings);
}

/** Begins what people want to learn, when its goods are there and nothing that matters more needs them. */
function learnSomething(
  world: World,
  people: Civilisation,
  home: Settlement,
  data: GameData,
): void {
  const { research } = people;
  const reason = home.reasons.find(({ goal }) => goal === 'learning');
  const technology = data.technologies.find(({ id }) => id === research.next);
  const store = world.stores.find(({ id }) => id === home.store);
  if (!technology || !store || !reason || research.technology) return;
  if (technology.needs.length > 0 && home.reasons.some(({ cause }) => cause === 'danger')) return;
  if (reason.waitsFor.length === 0 && canPayFor(technology, store)) {
    beginLearning(people, technology, store);
  }
}

/** What a place would do today. Changes nothing. */
function draft(
  here: Look,
  data: GameData,
): { plan: WorkPlan; reasons: Reason[]; buildings: string[] } {
  const { workers } = here;
  const day = new WorkDay(here);
  const supplies = new Supplies(here, data);
  const meals = workers > 0 ? [feedEverybody(here, day)] : [];
  // What matters most sets its materials aside first.
  const planned = goalsOf(here, supplies, data)
    .sort((a, b) => Number(isDanger(b)) - Number(isDanger(a)) || b.score - a.score)
    .map((goal): Planned => {
      const steps = goal.steps(supplies);
      return { goal, steps, reason: reasonFor(goal, steps) };
    });
  const send = ({ goal, steps, reason }: Planned, most: number): number => {
    const went =
      goal.goal === 'food' ? day.feed(goal, most, here.food.sources) : day.send(most, steps.tasks);
    reason.workers += went;
    return went;
  };

  // Danger takes whom it needs before anybody else.
  for (const each of planned) if (isDanger(each.goal)) send(each, day.left);
  shareOut(
    // With its goods ready, learning needs nobody, so something else has its turn.
    planned.filter(
      ({ goal, steps }) => !isDanger(goal) && (goal.goal !== 'learning' || steps.tasks.length > 0),
    ),
    day,
    send,
  );
  const daily = doDailyWork(here, day, planned, send);

  let { plan } = day;
  const [best] = here.food.sources;
  // With nothing of use to do anywhere, people look for food all the same.
  if (workers > 0 && plan.length === 0 && best) {
    plan = [{ kind: 'gather', resource: best.resource.id, share: fx(1) }];
  }
  return {
    plan,
    reasons: [...meals, ...planned.map(({ reason }) => reason), ...daily],
    buildings: planned
      .filter(({ reason }) => reason.workers > 0)
      .flatMap(({ steps }) => steps.buildings),
  };
}

const isDanger = ({ cause }: Goal): boolean => cause === 'danger';

/**
 * Food for today comes first of all. In winter the store helps, as much as it can until spring, so
 * that it is not empty halfway. In a drought or flood it gives what was gathered for it.
 */
function feedEverybody(here: Look, day: WorkDay): Reason {
  const { food, winterLeft, hardTime, habits } = here;
  const gone = add(food.eaten, food.spoiled);
  // One day's food stays, for the first morning of spring.
  const spare = max(fx(0), sub(food.held, food.eaten));
  let fromStore = winterLeft > 0 ? div(spare, fx(winterLeft)) : fx(0);
  if (hardTime?.until === 0 && winterLeft === 0) {
    // What was gathered for it beyond the usual, a little every day.
    const extra = sub(food.held, mul(food.eaten, foodDaysOf(habits)));
    fromStore = div(max(fx(0), extra), fx(hardTime.lasts));
  }
  const want = { food: max(fx(0), sub(gone, fromStore)) };
  return {
    goal: 'meals',
    cause: foodInDanger(here) ? 'danger' : 'need',
    need: fx(1),
    score: fx(0),
    workers: day.feed(want, day.left, food.sources),
    days: food.eaten > 0 ? div(food.held, food.eaten) : fx(0),
    building: null,
    waitsFor: [],
  };
}

/**
 * The goals share the free workers by score: twice the score, twice the people, up to what a goal can
 * use. What is over is shared again. A small camp does one thing at a time, and a town does many.
 */
function shareOut(
  planned: readonly Planned[],
  day: WorkDay,
  send: (to: Planned, most: number) => number,
): void {
  let open = planned.slice(0, 1 + Math.trunc(day.left / WORKERS_PER_GOAL));
  while (day.left > 0 && open.length > 0) {
    const shares = shareWorkers(
      day.left,
      open.map(({ goal }) => ({ kind: 'gather', resource: goal.goal, share: goal.score })),
    );
    const sizes = new Map(
      shares.map((row) => [row.kind === 'gather' ? row.resource : '', row.workers]),
    );
    // Who could not use all of them is done, and the others go on. So this ends.
    open = open.filter((each) => {
      const wanted = sizes.get(each.goal.goal) ?? 0;
      return send(each, wanted) === wanted;
    });
  }
}

/**
 * Whoever is left does daily work, as the way of life has it: some gather food, and the others go on
 * with what the goals still need and then fill the store with materials.
 */
function doDailyWork(
  here: Look,
  day: WorkDay,
  planned: readonly Planned[],
  send: (to: Planned, most: number) => number,
): Reason[] {
  const gatherers = Math.trunc((day.left * gatherersOf(here.habits) + SCALE / 2) / SCALE);
  let makers = day.left - gatherers;
  for (const each of planned) makers -= send(each, makers);
  const free = day.left;
  // A place fetches what it is good at before anything else.
  const best = here.gathersBest.filter((id) =>
    here.sources.some(({ resource }) => resource.id === id && resource.food === null),
  );
  const rank = (id: string): number => Number(best.includes(id));
  const materials = [...new Set<string>([...MATERIALS, ...best])]
    .map((resource) => ({
      job: { kind: 'gather', resource } as const,
      most: free,
    }))
    .sort(
      ({ job: a }, { job: b }) =>
        rank(b.resource) - rank(a.resource) || here.held(a.resource) - here.held(b.resource),
    );
  day.send(makers, materials);
  day.feed({ food: PLENTY }, day.left, scarceFirst(here));
  // The stores are full of food, so the last ones fetch materials too.
  day.send(day.left, materials);
  if (day.left === free) return [];
  return [
    {
      goal: 'daily work',
      cause: 'way of life',
      need: fx(0),
      score: fx(0),
      workers: free - day.left,
      days: null,
      building: null,
      waitsFor: [],
    },
  ];
}

/** Sources of food, those of the food group there is least of first, for a varied diet. */
function scarceFirst({ food, held }: Look): Source[] {
  const inStore = new Map<FoodGroup | null, Fx>();
  for (const { resource } of food.sources) {
    const sum = inStore.get(resource.food) ?? fx(0);
    inStore.set(resource.food, add(sum, held(resource.id)));
  }
  const of = ({ resource }: Source): Fx => inStore.get(resource.food) ?? fx(0);
  // The sort keeps the best yield first where two are equal.
  return [...food.sources].sort((a, b) => of(a) - of(b));
}

function reasonFor({ goal, cause, need, score, days }: Goal, steps: Steps): Reason {
  const { buildings, waitsFor } = steps;
  const [building = null] = buildings;
  return { goal, cause, need, score, workers: 0, days, building, waitsFor };
}

/** Puts what is wanted on the list of the place. What was begun is finished first. */
function listBuildings(home: Settlement, wanted: readonly string[]): void {
  const count = (list: readonly string[], id: string): number =>
    list.filter((each) => each === id).length;
  for (const id of new Set(wanted)) {
    const listed = count(
      home.sites.map(({ building }) => building),
      id,
    );
    for (let i = listed; i < count(wanted, id); i++) planBuilding(home, id);
  }
  const rank = ({ building, work }: Settlement['sites'][number]): number => {
    if (work > 0) return -1;
    const at = wanted.indexOf(building);
    return at < 0 ? wanted.length : at;
  };
  home.sites.sort((a, b) => rank(a) - rank(b));
}
