import type { Reason, Settlement } from '@alive/sim';
import { roomFor, toNumber } from '@alive/sim';
import {
  capital,
  days,
  fetched,
  foodWork,
  listOf,
  moreDays,
  nameOf,
  ordinal,
  whoDo,
  withArticle,
} from './advisor-words.ts';
import { DESIGN } from './design-data.ts';
import { foodDaysLeft, toolDaysLeft } from './supplies-left.ts';
import type { Advisor } from './session-view.ts';
import type { WorldState } from './worker-session.ts';

/** What can be in danger. */
export type Basic = 'food' | 'tools' | 'homes';
export const BASICS: readonly Basic[] = ['food', 'tools', 'homes'];

/** Something an advisor could say today. */
export interface Saying {
  /** Who says it. Without a name it is the Steward. */
  advisor?: Advisor;
  /** News about the same topic is not repeated until its `key` is another one. */
  topic: string;
  key: string;
  level: 'note' | 'warning';
  /** What matters more goes first. */
  rank: number;
  text: string;
  /** It tells what is not happening. That is only news after some days. */
  waits?: boolean;
}

/** What the Steward knows of a place besides today. */
export interface Past {
  /** It had tools at some time. */
  hadTools: boolean;
  /** The very first day of the game. */
  firstDay: boolean;
}

const WORKSHOPS = new Map(
  DESIGN.recipes.map(({ building, makes }) => [building, nameOf(makes)] as const),
);
/** What grows on a farm. */
const CROPS = new Map(
  DESIGN.resources.flatMap(({ id, raisedIn }) =>
    raisedIn ? [[raisedIn.building, nameOf(id)] as const] : [],
  ),
);

const isAbout = (basic: Basic, { goal }: Reason): boolean =>
  goal === basic || (basic === 'food' && goal === 'meals');

export const inDanger = ({ reasons }: Settlement, basic: Basic): boolean =>
  reasons.some((reason) => reason.cause === 'danger' && isAbout(basic, reason));

/** The news that something people cannot do without is in danger. */
export function dangerText(world: WorldState, home: Settlement, basic: Basic, past: Past): string {
  if (basic === 'food') return foodDanger(world, home, past);
  const reason = home.reasons.find(({ goal }) => goal === basic);
  if (basic === 'homes') {
    return `We are more people than our homes have room for, ${homesWork(home, reason)}.`;
  }
  const left = toolDaysLeft(world, home);
  const all = foodWork(home);
  const busy = all.workers > 0 && whoDo(home, all.workers).startsWith('everybody');
  if (left === 0 && !past.hadTools) {
    const shop = reason?.building === null ? workshopOf(home) : undefined;
    const have = shop ? `We have ${withArticle(shop)} but no tools yet` : 'We have no tools yet';
    return reason?.workers
      ? `${have}, so ${whoDo(home, reason.workers)} ${toolWork(home, reason)}.`
      : `${have}. ${toolsWait(reason, busy ? all.doing : undefined)}`;
  }
  const have = left === 0 ? 'We have no tools left' : `Our tools last ${moreDays(left)}`;
  return reason?.workers
    ? `${have}, so ${whoDo(home, reason.workers)} working on new ones.`
    : `${have}. ${toolsWait(reason, busy ? all.doing : undefined)}`;
}

function foodDanger(world: WorldState, home: Settlement, { firstDay }: Past): string {
  const { workers, doing } = foodWork(home);
  const so = workers > 0 ? `, so ${whoDo(home, workers)} ${doing}` : '';
  if (home.hungryDays > 0) {
    return `We have not had enough to eat for ${days(home.hungryDays)}${so}.`;
  }
  if (firstDay) return `Nothing is in store yet${so}.`;
  return `Food lasts ${moreDays(foodDaysLeft(world, home))}${so}.`;
}

const workshopOf = ({ buildings }: Settlement): string | undefined => {
  const shop = buildings.find((id) =>
    DESIGN.tools.some(({ good }) => good !== null && WORKSHOPS.get(id) === nameOf(good)),
  );
  return shop && nameOf(shop);
};

const toolWork = (home: Settlement, reason: Reason): string => {
  const materials = fetched(home, reason);
  return materials ? `fetching ${materials} for them` : 'making them';
};

function toolsWait(reason: Reason | undefined, everybody: string | undefined): string {
  if (everybody) return `New ones have to wait, as everybody is ${everybody}.`;
  if (reason?.waitsFor.length) return `New ones wait for ${listOf(reason.waitsFor)}.`;
  return 'New ones have to wait for what matters more.';
}

export function daysLeft(world: WorldState, home: Settlement, basic: Basic): number {
  if (basic === 'homes') return 0;
  return basic === 'food' ? foodDaysLeft(world, home) : toolDaysLeft(world, home);
}

/** What is said while the danger has just passed, until it is clear that it stays away. */
export function calmText(world: WorldState, home: Settlement, basic: Basic): string {
  if (basic === 'homes') return 'Our homes have room for all of us again.';
  const left = daysLeft(world, home, basic);
  const what = basic === 'food' ? 'Food lasts' : 'Our tools last';
  return left < 1
    ? `${what} ${moreDays(left)}, but more comes in now.`
    : `${what} ${days(Math.floor(left))} again.`;
}

function homesWork(home: Settlement, reason: Reason | undefined): string {
  return reason?.workers
    ? `so ${whoDo(home, reason.workers)} ${buildingWork(home, reason, 'house')}`
    : 'but new ones have to wait';
}

/** "fetching wood for our second house", or "building our second house". */
function buildingWork(home: Settlement, reason: Reason, building: string): string {
  const number = home.buildings.filter((id) => id === building).length + 1;
  const name = nameOf(building);
  const what = building === 'house' ? `our ${ordinal(number)} house` : withArticle(name);
  const materials = fetched(home, reason);
  return materials ? `fetching ${materials} for ${what}` : `building ${what}`;
}

/** What people do today and why, and what has to wait. A store that runs out soon is a warning. */
export function sayings(
  world: WorldState,
  home: Settlement,
  runsOut: Partial<Record<'food' | 'tools', number>>,
): Saying[] {
  return [
    ...warnings(world, home, runsOut),
    ...home.reasons.flatMap((reason) => (reason.cause === 'danger' ? [] : note(home, reason))),
  ];
}

function warnings(
  world: WorldState,
  home: Settlement,
  runsOut: Partial<Record<'food' | 'tools', number>>,
): Saying[] {
  const found: Saying[] = [];
  const add = (topic: Basic, text: string): void =>
    void found.push({ topic: `${topic} runs out`, key: '', level: 'warning', rank: 4, text });
  const { workers, doing } = foodWork(home);
  if (runsOut.food !== undefined) {
    const so = workers > 0 ? `, though ${whoDo(home, workers)} ${doing}` : '';
    add('food', `At this pace our food runs out in ${days(runsOut.food)}${so}.`);
  }
  const reason = home.reasons.find(({ goal }) => goal === 'tools');
  if (runsOut.tools !== undefined && reason) {
    const left = `Our tools last ${moreDays(toolDaysLeft(world, home))}`;
    const busy = workers > 0 && whoDo(home, workers).startsWith('everybody');
    add(
      'tools',
      reason.workers > 0
        ? `${left}, so ${whoDo(home, reason.workers)} working on new ones.`
        : `${left}. ${toolsWait(reason, busy ? doing : undefined)}`,
    );
  }
  return found;
}

function note(home: Settlement, reason: Reason): Saying[] {
  const { goal, cause, workers, building, waitsFor } = reason;
  const say = (key: string, rank: number, text: string): Saying[] => [
    { topic: goal, key, level: 'note', rank, text },
  ];
  // The Scholar tells about learning, and the Pathfinder about roads.
  if (goal === 'meals' || goal === 'daily work' || goal === 'learning' || goal === 'road')
    return [];
  if (workers === 0) {
    if (!building || waitsFor.length === 0) return [];
    const wanted = `${capital(withArticle(nameOf(building)))} waits for ${listOf(waitsFor)}`;
    const text = `${wanted}. Other work matters more now.`;
    return say(`${building} waits`, 1, text).map((saying) => ({ ...saying, waits: true }));
  }
  const who = whoDo(home, workers);
  const count = home.buildings.filter((id) => id === building).length;
  switch (goal) {
    case 'homes':
      if (!building) return [];
      return say(
        `${count}`,
        2,
        `We want room for children, so ${who} ${buildingWork(home, reason, building)}.`,
      );
    case 'farms':
      if (!building) return [];
      return say(
        `${count}`,
        2,
        `We know how to grow food, so ${who} ${buildingWork(home, reason, building)}.`,
      );
    case 'storage':
      if (!building) return [];
      return say(
        `${count}`,
        2,
        `We want to keep more food, so ${who} ${buildingWork(home, reason, building)}.`,
      );
    case 'tools':
      return building
        ? say(
            building,
            2,
            `We want better tools, so ${who} ${buildingWork(home, reason, building)}.`,
          )
        : say('making', 1, `We want tools for a whole season, so ${who} working on new ones.`);
    case 'food':
      if (cause === 'growing') {
        const { daysPerSeason } = DESIGN.defaults.time;
        const text = `With food for ${daysPerSeason} days we become a village, so ${who} gathering more.`;
        return say('growing', 3, text);
      }
      return cause === 'way of life'
        ? say('saving', 2, `We save for winter, so ${who} gathering more food.`)
        : say('filling', 1, `We want more food in store, so ${who} gathering extra.`);
  }
}

/** Something that was finished. */
export function builtText(home: Settlement, building: string): string {
  const number = home.buildings.filter((id) => id === building).length;
  if (building === 'house') {
    const room = Math.floor(toNumber(roomFor(home, DESIGN)));
    return `Our ${ordinal(number)} house is ready. We have room for ${room} people now.`;
  }
  if (building === 'storehouse') {
    return `Our ${number > 1 ? `${ordinal(number)} ` : ''}storehouse is ready, so we can keep more food.`;
  }
  const makes = WORKSHOPS.get(building);
  const grows = CROPS.get(building);
  if (grows) {
    const which = number > 1 ? `${ordinal(number)} ` : '';
    return `Our ${which}${nameOf(building)} is ready, so we can grow ${number > 1 ? 'more ' : ''}${grows}.`;
  }
  return `Our ${nameOf(building)} is ready${makes ? `, so we can make ${makes}` : ''}.`;
}

/** The line about the stores: those of the place where food is shortest. */
export function stewardStatus(world: WorldState): string {
  const [worst] = [...world.settlements].sort(
    (a, b) => foodDaysLeft(world, a) - foodDaysLeft(world, b),
  );
  if (!worst || worst.store === null) return 'Getting ready for the first day.';
  const food = foodDaysLeft(world, worst);
  const tools = Math.min(...world.settlements.map((home) => toolDaysLeft(world, home)));
  const first =
    food === 0
      ? 'No food in store'
      : `Food for ${food < 1 ? 'less than a day' : days(Math.floor(food))}`;
  const then =
    tools === 0
      ? 'no tools'
      : `tools for ${tools < 1 ? 'less than a day' : days(Math.floor(tools))}`;
  // "Food for 7 days, tools for 9."
  const short = food >= 2 && tools >= 1 ? then.replace(/ days?$/, '') : then;
  return `${first}, ${short}.`;
}
