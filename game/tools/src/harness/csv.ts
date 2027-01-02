import type { GameData } from '@alive/data';
import { MILESTONES } from './milestones.ts';
import type { GameRecord } from './play-game.ts';
import { HOLDS } from './watch-people.ts';

type Cell = string | number | null | undefined;

/** Three tables for a spreadsheet. Days count from the start of the game, and an empty cell is "never". */
export function tablesOf(
  games: readonly GameRecord[],
  { technologies }: Pick<GameData, 'technologies'>,
): Record<'peoples.csv' | 'years.csv' | 'work.csv', string> {
  const offered = technologies.filter((row) => row.offered).map(({ id }) => id);
  const rows = [...games]
    .sort((a, b) => a.seed - b.seed)
    .flatMap(({ seed, peoples }) =>
      peoples.map((people) => ({ key: [seed, people.civ + 1], people })),
    );
  const steps = MILESTONES.map(({ id }) => id);
  const learned = offered.map((id) => `learned_${id}`);
  const held = HOLDS.map((hold) => `days_${hold}`);
  return {
    'peoples.csv': table(
      ['world', 'people', ...steps, ...learned, 'nothing_new_from', 'nothing_new_to', 'role'],
      rows.map(({ key, people }) => [
        ...key,
        ...steps.map((id) => people.milestones[id]),
        ...offered.map((id) => people.learned[id]),
        people.stall.from,
        people.stall.to,
        people.roles[0],
      ]),
    ),
    'years.csv': table(
      ['world', 'people', 'year', 'size', 'places', 'regions', 'least_food_days', 'died', ...held],
      rows.flatMap(({ key, people }) =>
        people.years.map((row) => [
          ...[...key, row.year, row.people, row.places, row.regions],
          ...[round(row.foodDays), round(row.died), ...HOLDS.map((hold) => row.held[hold])],
        ]),
      ),
    ),
    'work.csv': table(
      ['world', 'people', 'kind', 'what', 'days', 'of_days'],
      rows.flatMap(({ key, people }) => [
        ...Object.entries(people.missing)
          .sort(byName)
          .map(([good, days]) => [...key, 'missing', good, days, null]),
        ...Object.entries(people.workplaces)
          .sort(byName)
          .map(([building, { days, idle }]) => [...key, 'idle', building, idle, days]),
      ]),
    ),
  };
}

const byName = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : 1);
const round = (value: number): number => Math.round(value * 1000) / 1000;

/** Every name and value here is a number or an id, so nothing ever needs quotes. */
const table = (head: readonly string[], rows: readonly Cell[][]): string =>
  [head, ...rows].map((row) => `${row.map((cell) => cell ?? '').join(',')}\n`).join('');
