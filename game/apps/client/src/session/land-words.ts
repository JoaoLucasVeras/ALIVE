import { cellCentre, idToCell } from '@alive/hex';
import type { Terrain } from '@alive/mapgen';
import type { Settlement, SpreadState } from '@alive/sim';
import {
  emptyRegions,
  hasBorder,
  isCrowded,
  roomOnLand,
  spreadState,
  TIERS,
  toNumber,
} from '@alive/sim';
import { days, withArticle } from './advisor-words.ts';
import { DESIGN } from './design-data.ts';
import type { AdvisorStatus, LandState } from './session-view.ts';
import type { Saying } from './steward-says.ts';
import { TIER_NAMES } from './tier-names.ts';
import type { WorldState } from './worker-session.ts';

const { spreading: RULES } = DESIGN.defaults;

type Known = Pick<WorldState, 'size' | 'regions' | 'settlements' | 'civilisation'>;

/** How a place stands with its land, by the same rule as the simulation and from what its people know. */
export function landStateOf(
  { size, regions, settlements, civilisation }: Known,
  home: Settlement,
): SpreadState {
  const taken = new Set(
    settlements.flatMap((other) => (other.id === home.id ? [] : other.regions)),
  );
  const groundOf = (id: number) => {
    const region = regions[id];
    return region?.now ? { mix: region.land.mix, ...region.now } : undefined;
  };
  return spreadState({ size, groundOf, taken, border: hasBorder(civilisation) }, home, DESIGN);
}

const peopleIn = ({ people }: Settlement): number => Math.floor(toNumber(people));
const regionsIn = (n: number): string => (n === 1 ? '1 region' : `${n} regions`);
const daysToGo = ({ spreadDays }: Settlement): number => Math.max(1, RULES.days - spreadDays);

/** Who could cover more land, as "a village". */
function largerTier({ tier }: Settlement): string {
  const next = TIERS[TIERS.indexOf(tier) + 1];
  return next ? withArticle(TIER_NAMES[next].toLowerCase()) : '';
}

/** What the settlement panel says about the land of a place. */
export function describeLand(world: Known, home: Settlement): LandState {
  const state = landStateOf(world, home);
  const room = roomOnLand(home, DESIGN);
  const crowded = isCrowded(state);
  const slower = 'More people than room, so it grows half as fast.';
  const empty = emptyRegions(home, DESIGN).length;
  switch (state) {
    case 'room':
      return { room, crowded, words: empty > 0 ? emptyWords(empty) : roomWords(home, room) };
    case 'spreading':
      return {
        ...{ room, crowded, words: `It spreads to new land in ${days(daysToGo(home))}.` },
        spreading: home.spreadDays / RULES.days,
      };
    case 'tier':
      return { room, crowded, words: `${slower} As ${largerTier(home)} it can take more land.` };
    case 'border':
      return { room, crowded, words: `${slower} The land beside it is not yours yet.` };
    case 'land':
      return { room, crowded, words: `${slower} No land beside it is free.` };
    case 'largest':
      return { room, crowded, words: `${slower} No place gets larger than this.` };
  }
}

const emptyWords = (empty: number): string =>
  empty === 1
    ? '1 region stands empty. It fills again first.'
    : `${empty} regions stand empty. They fill again first.`;

function roomWords(home: Settlement, room: number): string {
  const free = room - peopleIn(home);
  return free > 0 ? `Its land has room for ${free} more.` : 'Its land is full.';
}

/** A crowded place is worth a warning, and it is told why and what would help. */
export function landSayings(world: Known, home: Settlement): Saying[] {
  const state = landStateOf(world, home);
  if (!isCrowded(state)) return [];
  const full = `Our land has room for ${roomOnLand(home, DESIGN)} people and we are more, so we grow half as fast.`;
  const why: Partial<Record<SpreadState, string>> = {
    tier: `As ${largerTier(home)} we can take more land.`,
    border: 'The land beside us is not ours yet.',
    land: 'No land beside us is free.',
    largest: 'No place gets larger than ours.',
  };
  return [
    {
      ...{ advisor: 'Pathfinder', topic: 'land', key: state, level: 'warning', rank: 4 },
      text: `${full} ${why[state] ?? ''}`,
    },
  ];
}

export const GROUND: Readonly<Record<Terrain, string>> = {
  ...{ plains: 'plains', forest: 'forest', hills: 'hills', mountain: 'mountains' },
  ...{ desert: 'desert', wetland: 'wetland', tundra: 'tundra', lake: 'lake', sea: 'sea' },
};
/** Clockwise from the east. The map has its south at the bottom. */
const WAYS = [
  ...['east', 'south-east', 'south', 'south-west'],
  ...['west', 'north-west', 'north', 'north-east'],
];

/** In which direction one region lies from another, as "north-east". */
export function directionTo(size: Known['size'], from: number, to: number): string {
  const [here, there] = [idToCell(size, from), idToCell(size, to)].map(cellCentre);
  const angle = Math.atan2((there?.y ?? 0) - (here?.y ?? 0), (there?.x ?? 0) - (here?.x ?? 0));
  return (
    WAYS[(Math.round((angle * WAYS.length) / (2 * Math.PI)) + WAYS.length) % WAYS.length] ?? ''
  );
}

/** That a place has just taken its newest region. */
export function spreadText({ size, regions }: Known, home: Settlement): string {
  const [centre = 0] = home.regions;
  const newest = home.regions.at(-1) ?? centre;
  const terrain = regions[newest]?.land.mix[0]?.terrain;
  const where = `the ${terrain ? GROUND[terrain] : 'land'} in the ${directionTo(size, centre, newest)}`;
  return `We have spread to ${where}. Our land has room for ${roomOnLand(home, DESIGN)} people now.`;
}

/** The line about the land: that of the place with the least room. */
export function pathfinderStatus(world: Known): AdvisorStatus {
  const free = (home: Settlement): number => roomOnLand(home, DESIGN) - peopleIn(home);
  const [home] = [...world.settlements].sort((a, b) => free(a) - free(b) || a.id - b.id);
  if (!home) return { text: 'Waits until you have a home.', waits: true };
  const state = landStateOf(world, home);
  if (state === 'spreading') return { text: `New land in ${days(daysToGo(home))}.` };
  if (isCrowded(state)) return { text: 'Our land is too small for all of us.' };
  const land = regionsIn(home.regions.length);
  return { text: free(home) > 0 ? `${land}, room for ${free(home)} more.` : `${land}, all full.` };
}
