import type { Civilisation, Mover } from '@alive/sim';
import { guidanceOf, TICKS_PER_DAY, toNumber } from '@alive/sim';
import type { AdvisorNews } from './advisor-news.ts';
import { dateAfter } from './calendar.ts';
import { describeSettlement } from './describe-settlement.ts';
import type { StoreHistory } from './describe-stores.ts';
import { describeStores } from './describe-stores.ts';
import { DESIGN } from './design-data.ts';
import { FOLLOWED_FOCUS, FOLLOWED_LIFE } from './followed.ts';
import { pathfinderStatus } from './land-words.ts';
import { scholarStatus } from './scholar-says.ts';
import { NAME_IDEAS } from './story.ts';
import { stewardStatus } from './steward-says.ts';
import type { AdvisorStatus, GameState, LearningState, ResearchState } from './session-view.ts';
import type { WayHistory } from './way-changes.ts';
import { describeChanges } from './way-changes.ts';
import type { WorldState } from './worker-session.ts';

/** A quick start asks for no name, so the people gets the first one the opening story suggests. */
const USUAL_NAME = NAME_IDEAS[0];
export const nameOfPeople = ({ name }: Civilisation): string => name || USUAL_NAME;

/** The step that gives this advisor work replaces its line here. */
const WAITING = {
  Envoy: { text: 'Waits to meet other peoples.', waits: true },
} satisfies Record<string, AdvisorStatus>;

/**
 * What the panels show of the real world. It has only what the player's people knows, because the
 * screen is told nothing else. What the world does not keep yet, such as orders, is left out rather
 * than made up; the step that adds it to the world adds it here. With the `history` of its stores it can
 * also say when one runs out, with that of its `ways` when a new way of life has settled in, and with
 * its `news` what the advisors said.
 */
export function describeGame(
  world: WorldState,
  history?: StoreHistory,
  ways?: WayHistory,
  news?: AdvisorNews,
): GameState {
  const { civilisation, tick, speed, stopped } = world;
  const civ = nameOfPeople(civilisation);
  const day = Math.floor(tick / TICKS_PER_DAY);
  const research = researchOf(civilisation);
  const learning = learningOf(world);
  const stores = describeStores(world.stores, world.settlements, history);
  const walking = world.movers.reduce(
    (sum, mover) => sum + (mover.kind === 'settlers' ? Math.floor(toNumber(mover.people)) : 0),
    0,
  );
  return {
    civ,
    era: eraOf(civilisation),
    date: dateAfter(day),
    speed,
    settlements: world.settlements.map((home) => describeSettlement(world, home, civ)),
    ...(walking > 0 && { walking }),
    ...(stores && { stores }),
    ...(research && { research }),
    ...(learning && { learning }),
    guidance: guidanceOf(civilisation),
    followed: { focus: FOLLOWED_FOCUS, life: FOLLOWED_LIFE },
    wayChanges: describeChanges(civilisation.wayOfLife, civilisation.habits, day, ways),
    orders: [],
    offers: [],
    ordersFinished: 0,
    messages: news?.messages ?? [],
    advisors: {
      Steward: { text: stewardStatus(world) },
      Pathfinder: pathfinderLine(world),
      Scholar: scholarStatus(world),
      ...WAITING,
    },
    ...(stopped !== undefined && { stopped }),
  };
}

/** The line of the Pathfinder: the land, and who is on the way or lays a road. */
function pathfinderLine(world: WorldState): AdvisorStatus {
  const status = pathfinderStatus(world);
  const isOut = (kind: Mover['kind']): boolean => world.movers.some((mover) => mover.kind === kind);
  const road = world.settlements.find((home) => home.road);
  const end = world.settlements.find(({ id }) => id === road?.road?.to);
  const more = isOut('settlers')
    ? 'Settlers are on the way.'
    : end
      ? `A road to ${end.name} is being laid.`
      : isOut('scout')
        ? 'A scout is out.'
        : undefined;
  return more ? { ...status, text: `${status.text} ${more}` } : status;
}

/** The latest era whose opening technology the people knows. The first era needs none. */
function eraOf({ technologies }: Civilisation): string {
  const reached = DESIGN.eras.filter(
    ({ signature }) => signature === null || technologies.includes(signature),
  );
  return `${reached.at(-1)?.name ?? ''} era`;
}

function researchOf({ research }: Civilisation): ResearchState | undefined {
  const technology = DESIGN.technologies.find(({ id }) => id === research.technology);
  if (!technology) return undefined;
  const percent = Math.floor((research.done * 100) / technology.research);
  return { technology: technology.name, percent: Math.min(100, percent) };
}

function learningOf({
  civilisation,
  settlements,
  learning,
}: WorldState): LearningState | undefined {
  if (!learning) return undefined;
  const { technologies, research } = civilisation;
  const reasons = settlements.flatMap((home) => home.reasons);
  return {
    ...learning,
    known: technologies,
    technology: research.technology,
    next: research.next,
    done: research.done,
    waitsFor: reasons.find(({ goal }) => goal === 'learning')?.waitsFor ?? [],
    people: settlements.reduce((sum, { people }) => sum + Math.floor(toNumber(people)), 0),
  };
}
