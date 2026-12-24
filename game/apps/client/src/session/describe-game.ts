import type { Tier } from '@alive/sim';
import { guidanceOf, TICKS_PER_DAY, toNumber } from '@alive/sim';
import { dateAfter } from './calendar.ts';
import type { GameState, SettlementState } from './session-view.ts';
import type { WorldState } from './worker-session.ts';

/** Until the opening story lets the player choose a name, a people has the first one it suggests. */
const USUAL_NAME = 'Ashvale';

const TIERS: Readonly<Record<Tier, string>> = {
  camp: 'Camp',
  village: 'Village',
  town: 'Town',
  city: 'City',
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
  const settlement = describeSettlement(world, civ);
  return {
    civ,
    era: 'Stone era',
    date: dateAfter(Math.floor(tick / TICKS_PER_DAY)),
    speed,
    ...(settlement && { settlement }),
    guidance: guidanceOf(civilisation),
    orders: [],
    offers: [],
    ordersFinished: 0,
    messages: [],
    ...(stopped !== undefined && { stopped }),
  };
}

/** The people's oldest home. Choosing between several comes with clicking on the map. */
function describeSettlement({ settlements }: WorldState, civ: string): SettlementState | undefined {
  const [home] = settlements;
  if (!home) return undefined;
  const next = NEXT[home.tier];
  return {
    name: home.name || civ,
    tier: TIERS[home.tier],
    title: 'first home',
    people: Math.floor(toNumber(home.people)),
    regions: home.regions.length,
    ...(next && { next }),
    huts: [0, 0],
    workers: home.jobs.map(({ job, workers }) => ({ job, people: workers })),
    gained: {},
    neighbours: [],
  };
}
