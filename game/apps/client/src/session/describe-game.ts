import type { Civilisation, JobKind, Settlement, Tier } from '@alive/sim';
import { guidanceOf, JOB_KINDS, TICKS_PER_DAY, toNumber } from '@alive/sim';
import { dateAfter } from './calendar.ts';
import { DESIGN } from './design-data.ts';
import { NAME_IDEAS } from './story.ts';
import type { GameState, ResearchState, SettlementState } from './session-view.ts';
import type { WorldState } from './worker-session.ts';

/** A quick start asks for no name, so the people gets the first one the opening story suggests. */
const USUAL_NAME = NAME_IDEAS[0];

const TIERS: Readonly<Record<Tier, string>> = {
  camp: 'Camp',
  village: 'Village',
  town: 'Town',
  city: 'City',
};

/** The words of mockup 0.1. Which resource or building it is for comes with the real settlement panel. */
const JOBS: Readonly<Record<JobKind, string>> = {
  gather: 'Gathering',
  craft: 'Crafting',
  build: 'Building',
  haul: 'Hauling',
  learn: 'Learning',
};

/** What the next tier asks for, from the table of tiers in docs/GAME_VISION.md. */
const NEXT: Readonly<Partial<Record<Tier, SettlementState['next']>>> = {
  camp: {
    tier: 'Village',
    people: 50,
    needs: 'a storehouse (20 wood) and food for one season',
  },
};

/**
 * What the panels show of the real world. It has only what the player's people knows, because the
 * screen is told nothing else. What the world does not keep yet, such as stores, is left out rather
 * than made up; the step that adds it to the world adds it here.
 */
export function describeGame(world: WorldState): GameState {
  const { civilisation, tick, speed, stopped } = world;
  const civ = civilisation.name || USUAL_NAME;
  const research = researchOf(civilisation);
  return {
    civ,
    era: eraOf(civilisation),
    date: dateAfter(Math.floor(tick / TICKS_PER_DAY)),
    speed,
    settlements: world.settlements.map((home, i) => describeSettlement(home, civ, i === 0)),
    ...(research && { research }),
    guidance: guidanceOf(civilisation),
    orders: [],
    offers: [],
    ordersFinished: 0,
    messages: [],
    ...(stopped !== undefined && { stopped }),
  };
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

function describeSettlement(home: Settlement, civ: string, first: boolean): SettlementState {
  const next = NEXT[home.tier];
  return {
    id: home.id,
    name: home.name || civ,
    tier: TIERS[home.tier],
    ...(first && { title: 'first home' }),
    people: Math.floor(toNumber(home.people)),
    regions: home.regions,
    ...(next && { next }),
    huts: [0, 0],
    workers: workersByKind(home),
    gained: {},
    neighbours: [],
  };
}

function workersByKind({ jobs }: Settlement): SettlementState['workers'] {
  return JOB_KINDS.map((kind) => ({
    job: JOBS[kind],
    people: jobs.reduce((sum, job) => sum + (job.kind === kind ? job.workers : 0), 0),
  })).filter(({ people }) => people > 0);
}
