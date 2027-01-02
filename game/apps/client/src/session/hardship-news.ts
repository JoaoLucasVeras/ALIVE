import { distance, idToCell } from '@alive/hex';
import type { Hardship, Settlement } from '@alive/sim';
import { toNumber } from '@alive/sim';
import { days } from './advisor-words.ts';
import { dateAfter } from './calendar.ts';
import { DESIGN } from './design-data.ts';
import type { Message } from './session-view.ts';
import type { WorldState } from './worker-session.ts';

/** News about a drought or flood near a place. */
export interface HardshipNews extends Pick<Message, 'level' | 'text'> {
  /** The same one is told only once. */
  key: string;
}

/** Less than this part of the land is not worth telling. */
const SOME = 0.15;
/** From this part of the land on, all of it is meant. */
const MOST = 0.75;
/** The last water takes a day to go. */
const LAST_WATER = 1;
/** That it is over is news for so many days. */
const FRESH_DAYS = 5;

/** What is to tell today about the land where a place finds its food. `told` are the keys of older news. */
export function hardshipNews(
  world: WorldState,
  home: Settlement,
  day: number,
  told: (key: string) => boolean,
): HardshipNews[] {
  const near = landAround(world, home);
  const all = new Map<string, { hardship: Hardship; regions: number[] }>();
  for (const id of near) {
    const hardship = world.regions[id]?.now?.hardship;
    if (!hardship) continue;
    const key = `${home.id} ${hardship.kind} ${hardship.starts}`;
    const row = all.get(key);
    if (row) row.regions.push(id);
    else all.set(key, { hardship, regions: [id] });
  }
  return [...all].flatMap(([key, { hardship, regions }]): HardshipNews[] => {
    const { kind, starts, ends } = hardship;
    const say = (when: string, level: Message['level'], text: string): HardshipNews[] =>
      told(`${key} ${when}`) ? [] : [{ key: `${key} ${when}`, level, text }];
    const share = regions.length / near.length;
    if (share < SOME) return [];
    if (day < starts) return say('comes', 'warning', comingText(home, kind, starts - day));
    if (day < ends) return say('here', 'warning', hereText(hardship, share));
    const over = kind === 'flood' ? ends + LAST_WATER : ends;
    const isNews = told(`${key} here`) && day >= over && day < over + FRESH_DAYS;
    return isNews ? say('over', 'note', overText(world, home, hardship, regions)) : [];
  });
}

/** The land people see within the walk of a day. Water gives them nothing on foot. */
function landAround({ size, regions }: WorldState, home: Settlement): number[] {
  const steps = DESIGN.defaults.gathering.regionsAround;
  const from = home.regions.map((id) => idToCell(size, id));
  return regions.flatMap((region, id) => {
    const main = region?.now && region.land.mix[0]?.terrain;
    if (!main || main === 'sea' || main === 'lake') return [];
    return from.some((cell) => distance(cell, region.land) <= steps) ? [id] : [];
  });
}

function comingText(home: Settlement, kind: Hardship['kind'], until: number): string {
  const gathers = home.reasons.some(({ goal, workers }) => goal === 'food' && workers > 0);
  const so = gathers ? ', so we gather more food now' : '';
  const when = `In about ${days(until)}`;
  return kind === 'drought'
    ? `It has not rained for weeks. ${when} the land around us dries out${so}.`
    : `The river is rising. ${when} it floods the land beside it${so}.`;
}

function hereText({ kind, ends }: Hardship, share: number): string {
  const left = toNumber(DESIGN.defaults.disasters[kind].foodMultiplier);
  const amount = left === 0 ? 'no food' : left === 0.5 ? 'half as much food' : 'much less food';
  if (kind === 'flood') {
    return `The river has flooded the land beside it. We find ${amount} there until the water goes.`;
  }
  const until = dateAfter(ends).season.toLowerCase();
  const where = share >= MOST ? 'The land around us' : 'Part of the land around us';
  return `The drought is here. ${where} gives ${amount} until ${until}.`;
}

function overText(
  world: WorldState,
  home: Settlement,
  { kind, ends }: Hardship,
  regions: readonly number[],
): string {
  if (kind === 'drought') {
    return dateAfter(ends).season === 'Winter'
      ? 'It rains again. The land gives food again, as much as in any winter.'
      : 'It rains again. The land gives as much food as before.';
  }
  const canFarm = regions.some((id) =>
    world.regions[id]?.land.mix.some(({ terrain }) => terrain === 'plains'),
  );
  const farms = canFarm && home.buildings.includes('farm');
  return `The water is gone. It left rich soil${farms ? ', so our farms grow more' : ''}.`;
}
