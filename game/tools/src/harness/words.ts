import type { GameData } from '@alive/data';
import type { Summary } from './summary.ts';
import type { Hold } from './watch-people.ts';

/** What each thing that holds people back is called. */
export const HOLD_WORDS: Record<Hold, string> = {
  hungry: 'Hungry',
  homes: 'No room in the houses',
  land: 'No room on the land',
  goods: 'Waiting for goods to learn',
  nothing: 'Nothing left to learn',
};

export const count = (value: number, digits = 0): string =>
  value.toLocaleString('en-US', { maximumFractionDigits: digits });

/** A part of a whole. What is there but rounds to nothing is never called 0%. */
export const percent = (share: number): string =>
  share > 0 && share < 0.01 ? 'under 1%' : `${Math.round(share * 100)}%`;

/** Minutes a player waits for a day of the game at normal speed. */
export const minutesOf = (day: number, { defaults }: Pick<GameData, 'defaults'>): number =>
  (day * defaults.time.secondsPerDay) / 60;

/** The summary as plain text, for the command line and `summary.txt`. */
export function summaryText(summary: Summary, title: string, data: GameData): string {
  const { games, peoples, faults, milestones, technologies, years, missing, idle, stall } = summary;
  const row = (name: string, text: string): string => `  ${name.padEnd(30)} ${text}`;
  const arrival = ({ name, reached, days, waitsFor }: Summary['milestones'][number]): string => {
    if (!days) return row(name, `nobody${waitsFor ? `, waits for ${waitsFor}` : ''}`);
    const minutes = count(minutesOf(days.middle, data));
    const range = `${String(days.least).padStart(4)} to ${String(days.most).padStart(4)}`;
    const who = reached < peoples ? `, ${reached} of ${peoples} peoples` : '';
    return row(name, `day ${String(days.middle).padStart(4)}  (${range}), minute ${minutes}${who}`);
  };
  const last = years.length;
  const some = years.filter(({ year }) => year === 1 || year % 5 === 0 || year === last);
  return [
    title,
    `${games} games, ${peoples} peoples. The first number is the middle one, then the least and the most.`,
    ...(faults.length > 0 ? ['', 'STOPPED BY A FAULT'] : []),
    ...faults.map(({ seed, day, fault }) => row(`World ${seed}, day ${day}`, fault)),
    ...['', 'Steps', ...milestones.map(arrival)],
    ...['', 'Technologies', ...technologies.map(arrival)],
    ...['', 'People at the end of a year'],
    ...some.map(({ year, people: { middle, least, most } }) =>
      row(`Year ${year}`, `${count(middle)}  (${count(least)} to ${count(most)})`),
    ),
    ...['', 'People at the end, by what their first place is good at'],
    ...summary.roles.map(({ name, peoples: many, people: { middle, least, most } }) =>
      row(name, `${count(middle)}  (${count(least)} to ${count(most)}), ${many} peoples`),
    ),
    ...['', 'Hunger'],
    row('Peoples ever hungry', `${summary.hungry} of ${peoples}`),
    row('People lost', count(summary.died)),
    ...['', 'Days on which something planned still missed'],
    ...missing.map(({ name, share }) => row(name, percent(share))),
    ...['', 'Workplaces where nobody worked'],
    ...idle.map(({ name, share }) => row(name, percent(share))),
    ...['', 'Longest time without anything new'],
    row('Days', stall ? `${stall.middle}  (${stall.least} to ${stall.most})` : 'none'),
    ...['', 'Peoples to look at'],
    ...summary.unusual.map(({ what, unit, found }) =>
      row(
        what,
        `world ${found.seed}, people ${found.civ + 1}: ${unit === 'day' ? 'day ' : ''}${count(found.value)}${unit === 'day' ? '' : ` ${unit}`}`,
      ),
    ),
    '',
  ].join('\n');
}
