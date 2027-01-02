import type { Settlement, Settlers } from '@alive/sim';
import { fx, heldWell, toNumber } from '@alive/sim';
import { capital, days, whoDo } from './advisor-words.ts';
import { DESIGN } from './design-data.ts';
import { directionTo } from './land-words.ts';
import type { Saying } from './steward-says.ts';
import type { WorldState } from './worker-session.ts';

const { settlers: RULES, roads: ROADS } = DESIGN.defaults;
const NUMBERS: Readonly<Record<number, string>> = { 1: 'one', 2: 'two', 5: 'five', 10: 'ten' };
const inWords = (n: number): string => NUMBERS[n] ?? `${n}`;
const GROUP = inWords(RULES.people);

type Known = Pick<WorldState, 'size'>;

/** That people have left to found a place. True for as long as they are on the way. */
export function settlersLeftText({ size }: Known, { region, goal, cause }: Settlers): string {
  const where = `${GROUP} of us have left to found a new camp in the ${directionTo(size, region, goal)}`;
  return cause === 'full'
    ? `Our land is too small for all of us, so ${where}.`
    : `Expansion is High, so ${where}.`;
}

/** That a new place stands. `from` is where its people came from. */
export function foundedText({ size }: Known, camp: Settlement, from?: Settlement): string {
  const [here = 0] = camp.regions;
  const way = from ? directionTo(size, from.regions[0] ?? here, here) : undefined;
  const people = Math.floor(toNumber(camp.people));
  return `${capital(inWords(people))} settlers have founded ${camp.name}${way ? ` in the ${way}` : ''}.`;
}

/** That settlers live with their people again, as they found no land. */
export const turnedBackText = (place: string): string =>
  `Our settlers found no free land, so they live in ${place} now.`;

/** That people begin a road, as the other place can live by itself. */
export const roadBegunText = (place: string): string =>
  `${place} can feed itself now, so we are laying a road there. Then we share one store.`;

export const roadReadyText = (place: string): string =>
  `The road to ${place} is ready, so we share one store now.`;

/** Why nobody founds a place, and what would change that. */
export function settlerSayings({ size, settlements, civilisation }: WorldState): Saying[] {
  const { settling, focus } = civilisation;
  const { region, waits } = settling;
  const home = settlements[0]?.regions[0];
  const say = (key: string, rank: number, text: string, isLong = false): Saying[] => [
    {
      ...{ advisor: 'Pathfinder', topic: 'settlers', key, level: 'note', rank, text },
      ...(isLong && { waits: true }),
    },
  ];
  const where =
    region !== null && home !== undefined ? ` in the ${directionTo(size, home, region)}` : '';
  switch (waits) {
    case 'priority':
      if (focus.expansion === 'low') return [];
      return say(
        'priority',
        1,
        `There is good land for a new camp${where}. If you set Expansion to High, ${GROUP} of us go there.`,
      );
    case 'places': {
      const most = heldWell(civilisation, DESIGN);
      const held = `As a ${civilisation.stage} we hold only ${inWords(most)} places well`;
      return say(
        'places',
        2,
        `${held}, so nobody founds another unless you set Expansion to High.`,
      );
    }
    case 'danger':
    case 'food':
      return say(
        'food',
        2,
        `${capital(GROUP)} of us want to found a new camp${where}, but first we need more food.`,
        true,
      );
    case 'land':
      if (focus.expansion !== 'high') return [];
      return say(
        'land',
        2,
        `We know no good free land for a new camp within ${days(RULES.mostDays)} on foot.`,
        true,
      );
    default:
      return [];
  }
}

/** What holds up a road, or who lays it. */
export function roadSayings(settlements: readonly Settlement[], home: Settlement): Saying[] {
  const reason = home.reasons.find(({ goal }) => goal === 'road');
  const end = settlements.find(({ id }) => id === home.road?.to);
  if (!reason || !home.road || !end) return [];
  const say = (key: string, rank: number, text: string): Saying => ({
    ...{ advisor: 'Pathfinder', topic: 'road', key: `${end.id} ${key}`, level: 'note', rank, text },
  });
  const laying = home.jobs.reduce((n, job) => n + (job.kind === 'road' ? job.workers : 0), 0);
  if (laying > 0) {
    const left = home.road.way.length - 1 - home.road.laid;
    const more = left === 1 ? 'the last region' : `${left} more regions`;
    const text = `${capital(whoDo(home, laying))} laying the road to ${end.name}, with ${more} to go.`;
    return [say('work', 1, text)];
  }
  if (home.road.work === fx(0) && reason.waitsFor.length > 0) {
    const need = Math.ceil(toNumber(ROADS.stonePerRegion));
    const text = `The road to ${end.name} waits for stone. Each region of it takes ${need}.`;
    return [{ ...say('stone', 2, text), waits: true }];
  }
  return [];
}
