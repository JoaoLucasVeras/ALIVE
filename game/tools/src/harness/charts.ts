import type { GameData } from '@alive/data';
import type { Spread, Summary } from './summary.ts';
import { HOLDS } from './watch-people.ts';
import { count, HOLD_WORDS, minutesOf, percent } from './words.ts';

/** When the plan wants people to reach the Bronze era, in minutes at normal speed (BUILD_PLAN.md, C13). */
const BRONZE_MINUTES = [15, 25] as const;

/** Text from the data, made safe for a page. */
export const safe = (text: string): string =>
  text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);

const at = (part: number): string => `${Math.round(part * 10000) / 100}%`;
/** What the pointer shows: the value first, and then what it is. */
const tip = (...lines: string[]): string => `data-tip="${safe(lines.join('\n'))}"`;

/** All the charts of a summary, as a piece of a page. The words come with their numbers in tables. */
export function chartsOf(summary: Summary, data: GameData): string {
  return [
    tiles(summary, data),
    section(
      'How fast peoples grow',
      'People at the end of each year. The line is the middle people, and eight of ten lie inside the band.',
      growth(summary),
      table(
        ['Year', 'Middle', 'Eight of ten', 'All'],
        summary.years.map(({ year, people }) => [
          String(year),
          count(people.middle),
          range(people.low, people.high),
          range(people.least, people.most),
        ]),
      ),
    ),
    section(
      'What their village is good at',
      'The middle number of people at the end, by the role of their first village.',
      bars(
        summary.roles.map(({ name, peoples, people }) => ({
          ...{ name, value: people.middle, shown: count(people.middle) },
          more: [
            `${count(people.middle)} people`,
            `${name}, the middle of ${count(peoples)} peoples`,
            `All: ${range(people.least, people.most)}`,
          ],
        })),
      ),
      table(
        ['Role', 'Peoples', 'Middle', 'Eight of ten', 'All'],
        summary.roles.map(({ name, peoples, people }) => [
          ...[name, count(peoples), count(people.middle)],
          ...[range(people.low, people.high), range(people.least, people.most)],
        ]),
      ),
    ),
    section(
      'When they reach each step',
      'The dot is the middle people, the thick bar holds eight of ten, and the thin line all of them. Steps with an item number wait for that item of the checklist.',
      arrivals([...summary.milestones], summary, data, true),
      arrivalTable(summary.milestones, summary, data),
    ),
    section(
      'When they learn each technology',
      'The same, for everything people can learn so far.',
      arrivals(summary.technologies, summary, data),
      arrivalTable(summary.technologies, summary, data),
    ),
    section(
      'What holds them back',
      'The stronger the colour, the more days of that year. Empty is never.',
      holds(summary),
      table(
        ['Year', ...HOLDS.map((hold) => HOLD_WORDS[hold])],
        summary.years.map(({ year, held }) => [
          String(year),
          ...HOLDS.map((hold) => percent(held[hold])),
        ]),
      ),
    ),
    section(
      'How close they come to hunger',
      'The least food in store in each year, in days. Everybody starts with nothing. The line is the middle people, and the lower edge of the band is the worst.',
      food(summary),
      table(
        ['Year', 'Middle', 'Worst', 'Peoples hungry', 'People lost'],
        summary.years.map(({ year, foodDays, hungry, died }) => [
          String(year),
          count(foodDays.middle, 1),
          count(foodDays.least, 1),
          count(hungry),
          count(died),
        ]),
      ),
    ),
    `<div class="two">${section(
      'What they are short of',
      'Part of all days on which something planned still missed it.',
      shares(summary.missing, 'of all days'),
      workTable(summary.missing),
    )}${section(
      'Workplaces nobody uses',
      'Part of their days on which nobody worked there.',
      shares(summary.idle, 'of its days'),
      workTable(summary.idle),
    )}</div>`,
    `<section><h2>Peoples to look at</h2>${table(
      ['What', 'World', 'People', 'How much'],
      summary.unusual.map(({ what, unit, found }) => [
        what,
        String(found.seed),
        String(found.civ + 1),
        unit === 'day' ? `Day ${count(found.value)}` : `${count(found.value)} ${unit}`,
      ]),
    )}</section>`,
  ].join('\n');
}

const range = (from: number, to: number): string => `${count(from)} to ${count(to)}`;

function section(title: string, says: string, chart: string, numbers: string): string {
  return `<section><h2>${title}</h2><p>${says}</p>${chart}<details><summary>The numbers</summary>${numbers}</details></section>`;
}

function table(head: readonly string[], rows: readonly string[][]): string {
  const cells = (row: readonly string[], tag: string): string =>
    `<tr>${row.map((cell) => `<${tag}>${safe(cell)}</${tag}>`).join('')}</tr>`;
  return `<div class="scroll"><table><thead>${cells(head, 'th')}</thead><tbody>${rows.map((row) => cells(row, 'td')).join('')}</tbody></table></div>`;
}

function tiles(summary: Summary, data: GameData): string {
  const last = summary.years.at(-1);
  const { stall, faults } = summary;
  const tile = (name: string, value: string, more: string): string =>
    `<div><dt>${name}</dt><dd>${value}</dd><p>${more}</p></div>`;
  return `<dl class="tiles">${[
    tile('Games', count(summary.games), `${count(summary.peoples)} peoples`),
    tile(
      'Stopped by a fault',
      count(faults.length),
      faults[0]
        ? `World ${faults[0].seed}, day ${faults[0].day}: ${safe(faults[0].fault)}`
        : 'Every game played to its end',
    ),
    tile(
      `People after ${last?.year ?? 0} years`,
      count(last?.people.middle ?? 0),
      last ? range(last.people.least, last.people.most) : '',
    ),
    tile('Peoples ever hungry', count(summary.hungry), `${count(summary.died)} people lost`),
    tile(
      'Longest time without anything new',
      stall ? `${count(stall.middle)} days` : 'None',
      stall ? `${count(minutesOf(stall.middle, data))} minutes at normal speed` : '',
    ),
  ].join('')}</dl>`;
}

/** The largest number on an axis, and the steps to it: 1, 2 or 5 and then only zeros. */
export function axisFor(highest: number): number[] {
  const most = Math.max(highest, 1);
  const size = 10 ** Math.floor(Math.log10(most / 4));
  const step = [1, 2, 5, 10].map((by) => by * size).find((by) => by * 5 >= most) ?? size * 10;
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, i) => i * step);
}

/** A line with a band around it, one point for each year. */
function yearly(
  years: Summary['years'],
  name: string,
  unit: string,
  of: (row: Summary['years'][number]) => Spread,
  band: (spread: Spread) => [number, number],
  says: (row: Summary['years'][number]) => string[],
): string {
  if (years.length === 0) return '';
  const axis = axisFor(Math.max(...years.map((row) => Math.max(of(row).middle, band(of(row))[1]))));
  const top = axis.at(-1) ?? 1;
  const x = (i: number): number => ((i + 0.5) / years.length) * 1000;
  const y = (value: number): number => (1 - value / top) * 1000;
  const point = (value: number, i: number): string => `${x(i).toFixed(1)},${y(value).toFixed(1)}`;
  const middle = years.map((row, i) => point(of(row).middle, i));
  const edge = (side: 0 | 1): string[] => years.map((row, i) => point(band(of(row))[side], i));
  const marks = years.length > 12 ? 5 : 1;
  return `<div class="plot" role="group" aria-label="${safe(name)}"><div class="unit">${unit}</div><div class="area">${axis
    .map(
      (value) => `<i class="line" style="top:${at(1 - value / top)}"><b>${count(value, 1)}</b></i>`,
    )
    .join(
      '',
    )}<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><polygon points="${[...edge(1), ...edge(0).reverse()].join(' ')}"/><polyline points="${middle.join(' ')}"/></svg>${years
    .map((row, i) => {
      const dot = `<u style="top:${at(1 - of(row).middle / top)}"></u>`;
      const label = (i + 1) % marks === 0 || i === 0 ? `<b>${row.year}</b>` : '';
      return `<span class="year" style="left:${at(i / years.length)};width:${at(1 / years.length)}" tabindex="0" ${tip(...says(row))}>${dot}${label}</span>`;
    })
    .join('')}</div><div class="foot">Year</div></div>`;
}

const growth = ({ years }: Summary): string =>
  yearly(
    years,
    'People by year',
    'People',
    (row) => row.people,
    ({ low, high }) => [low, high],
    ({ year, people }) => [
      `${count(people.middle)} people`,
      `The middle people in year ${year}`,
      `Eight of ten: ${range(people.low, people.high)}`,
      `All: ${range(people.least, people.most)}`,
    ],
  );

const food = ({ years }: Summary): string =>
  yearly(
    years,
    'Least food in store by year',
    'Days of food',
    (row) => row.foodDays,
    ({ least, high }) => [least, high],
    ({ year, foodDays, hungry, died }) => [
      `${count(foodDays.middle, 1)} days of food`,
      `The least in year ${year}, middle people`,
      `Worst people: ${count(foodDays.least, 1)}`,
      `Hungry: ${count(hungry)} peoples, ${count(died)} people lost`,
    ],
  );

type Arrival = Summary['milestones'][number];

/** One row for each step, on an axis of years. */
function arrivals(
  rows: readonly Arrival[],
  { years, peoples }: Summary,
  data: GameData,
  withPlan = false,
): string {
  const { daysPerYear } = data.defaults.time;
  const last = years.length * daysPerYear;
  if (last === 0) return '';
  const part = (day: number): number => Math.min(1, day / last);
  const planned = BRONZE_MINUTES.map((minute) => minute / minutesOf(1, data));
  const plan = (id: string): string => {
    const [from = 0, to = 0] = planned;
    if (!withPlan || id !== 'bronze' || from >= last) return '';
    return `<i class="plan" style="left:${at(part(from))};width:${at(part(to) - part(from))}" ${tip(`Minute ${BRONZE_MINUTES.join(' to ')}`, 'When the plan wants the Bronze era')}></i>`;
  };
  const marks = axisFor(years.length).filter((year) => year <= years.length);
  const grid = marks
    .map((year) => `<i class="mark" style="left:${at(year / years.length)}"></i>`)
    .join('');
  const line = ({ id, name, reached, days, waitsFor }: Arrival): string => {
    const note = waitsFor ? waitsFor.replace('item', 'Item') : '';
    const missed = reached < peoples && reached > 0 ? `${count(reached)} of ${count(peoples)}` : '';
    const mark = days
      ? `<i class="all" style="left:${at(part(days.least))};width:${at(part(days.most) - part(days.least))}"></i><span class="span" tabindex="0" style="left:${at(part(days.least))};width:${at(part(days.most) - part(days.least))}" ${tip(
          `Day ${count(days.middle)}, minute ${count(minutesOf(days.middle, data))}`,
          name,
          `Eight of ten: day ${range(days.low, days.high)}`,
          `All: day ${range(days.least, days.most)}`,
          `Reached by ${count(reached)} of ${count(peoples)} peoples`,
        )}></span><i class="most" style="left:${at(part(days.low))};width:${at(part(days.high) - part(days.low))}"></i><u style="left:${at(part(days.middle))}"></u>`
      : `<em>${safe(note || 'Nobody')}</em>`;
    return `<div class="row${days ? '' : ' never'}"><span>${safe(name)}${missed ? ` <small>${missed}</small>` : ''}</span><div>${grid}${plan(id)}${mark}</div></div>`;
  };
  const key =
    withPlan && (planned[0] ?? last) < last
      ? '<p class="key"><i class="plan"></i>When the plan wants the Bronze era</p>'
      : '';
  return `<div class="rows">${rows.map(line).join('')}<div class="row axis"><span></span><div>${marks
    .map((year) => `<b style="left:${at(year / years.length)}">${year}</b>`)
    .join('')}</div></div></div><div class="foot">Years</div>${key}`;
}

const arrivalTable = (rows: readonly Arrival[], { peoples }: Summary, data: GameData): string =>
  table(
    ['Step', 'Middle day', 'Minute', 'Eight of ten', 'All', 'Reached by'],
    rows.map(({ name, reached, days, waitsFor }) => [
      name,
      ...(days
        ? [
            count(days.middle),
            count(minutesOf(days.middle, data)),
            range(days.low, days.high),
            range(days.least, days.most),
          ]
        : ['', '', '', waitsFor ? `Waits for ${waitsFor}` : '']),
      `${count(reached)} of ${count(peoples)}`,
    ]),
  );

function holds({ years }: Summary): string {
  const row = (name: string, cells: string, kind = ''): string =>
    `<div class="row${kind}"><span>${name}</span><div>${cells}</div></div>`;
  const marks = years.length > 12 ? 5 : 1;
  const numbers = years
    .map(({ year }) => `<b>${year === 1 || year % marks === 0 ? year : ''}</b>`)
    .join('');
  return `<div class="rows heat">${HOLDS.map((hold) =>
    row(
      HOLD_WORDS[hold],
      years
        .map(
          ({ year, held }) =>
            `<i style="--part:${at(held[hold] > 0 ? Math.max(0.1, held[hold]) : 0)}" ${tip(`${percent(held[hold])} of the days`, `${HOLD_WORDS[hold]}, year ${year}`)}></i>`,
        )
        .join(''),
    ),
  ).join('')}${row('', numbers, ' axis')}</div><div class="foot">Year</div>`;
}

interface Bar {
  name: string;
  value: number;
  shown: string;
  more: string[];
}

function bars(rows: readonly Bar[]): string {
  if (rows.length === 0) return '<p class="none">Nothing</p>';
  const most = Math.max(...rows.map(({ value }) => value)) || 1;
  return `<div class="rows bars">${rows
    .map(
      ({ name, value, shown, more }) =>
        `<div class="row" tabindex="0" ${tip(...more)}><span>${safe(name)}</span><div><i style="width:${at((value / most) * 0.8)}"></i><b>${shown}</b></div></div>`,
    )
    .join('')}</div>`;
}

const shares = (rows: Summary['missing'], of: string): string =>
  bars(
    rows.map(({ name, share, peoples }) => ({
      ...{ name, value: share, shown: percent(share) },
      more: [`${percent(share)} ${of}`, name, `${count(peoples)} peoples`],
    })),
  );

const workTable = (rows: Summary['missing']): string =>
  table(
    ['What', 'Part', 'Peoples'],
    rows.map(({ name, share, peoples }) => [name, percent(share), count(peoples)]),
  );
