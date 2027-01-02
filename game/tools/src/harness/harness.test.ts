import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import type { World } from '@alive/sim';
import { hashWorld, startGame, step, TICKS_PER_DAY } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { askedFor } from './asked.ts';
import { axisFor, chartsOf } from './charts.ts';
import { tablesOf } from './csv.ts';
import { pageOf } from './page.ts';
import type { GameRecord } from './play-game.ts';
import { playGame } from './play-game.ts';
import { spreadOf, summarise } from './summary.ts';
import { summaryText } from './words.ts';

const data = loadGameData(gameData);
const SMALL = { civilisations: 2, size: 'small' } as const;
const YEAR = data.defaults.time.daysPerYear;
const games = [3, 4].map((seed) => playGame({ seed, ...SMALL }, 2 * YEAR, data));

/** A game with something changed before every tick. */
const playWith = (change: (world: World) => void, days: number): GameRecord =>
  playGame({ seed: 3, ...SMALL }, days, data, (world) => {
    change(world);
    step(world, data);
  });

describe('one game', () => {
  it('is the game that a player would have, and watching does not change it', () => {
    let played: World | undefined;
    playWith((world) => void (played = world), 30);
    const world = startGame({ seed: 3, ...SMALL }, data);
    for (let tick = 0; tick < 30 * TICKS_PER_DAY; tick++) step(world, data);
    expect(played && hashWorld(played)).toBe(hashWorld(world));
  });

  it('tells what the world has at the end of each year', () => {
    const world = startGame({ seed: 3, ...SMALL }, data);
    for (let year = 1; year <= 2; year++) {
      for (let tick = 0; tick < YEAR * TICKS_PER_DAY; tick++) step(world, data);
      games[0]?.peoples.forEach(({ years }, civ) => {
        const [home] = world.settlements.filter((each) => each.civ === civ);
        expect(years[year - 1]).toMatchObject({ year, places: 1, regions: home?.regions.length });
        expect(years[year - 1]?.people).toBe((home?.people ?? 0) / 1000);
      });
    }
    games[0]?.peoples.forEach(({ learned }, civ) =>
      expect(Object.keys(learned).sort()).toEqual(world.civilisations[civ]?.technologies),
    );
  });

  it('keeps the first day of each step, and what nobody can reach stays open', () => {
    for (const { milestones, learned } of games.flatMap(({ peoples }) => peoples)) {
      expect(milestones.tools).toBeGreaterThan(1);
      expect(milestones.first_idea).toBe(Math.min(...Object.values(learned).filter((d) => d > 1)));
      expect(milestones).toMatchObject({ village: null, tribe: null, bronze: null, town: null });
    }
  });

  it('tells when a people reaches the Bronze era, once it can', () => {
    const { peoples } = playWith((world) => {
      if (world.tick === 12 * TICKS_PER_DAY)
        world.civilisations[1]?.technologies.unshift('bronze_working');
    }, 15);
    expect(peoples.map(({ milestones }) => milestones.bronze)).toEqual([null, 13]);
  });

  it('notices hunger and who is lost to it', () => {
    // With everybody away nobody gathers.
    const { peoples } = playWith((world) => {
      for (const home of world.settlements) home.away = 99;
    }, 30);
    const [year] = peoples[0]?.years ?? [];
    expect(year?.held.hungry).toBeGreaterThan(20);
    expect(year?.died).toBeGreaterThan(0);
    expect(year?.died).toBeCloseTo(10 - (year?.people ?? 0), 0);
  });

  it('notices workplaces that nobody uses', () => {
    const { peoples } = playWith((world) => {
      for (const home of world.settlements) {
        if (!home.buildings.includes('smithy')) home.buildings.push('smithy', 'smithy');
      }
    }, 10);
    expect(peoples[0]?.workplaces.smithy).toEqual({ days: 20, idle: 20 });
    expect(peoples[0]?.workplaces).not.toHaveProperty('house');
  });

  it('keeps what the first place is good at', () => {
    const { peoples } = playWith((world) => {
      if (world.settlements[0]) world.settlements[0].roles = ['mining'];
    }, 3);
    expect(peoples.map(({ roles }) => roles)).toEqual([['mining'], []]);
    const { roles } = summarise([{ seed: 3, days: 3, fault: null, peoples }], data);
    expect(roles).toMatchObject([{ id: 'mining', name: 'Mining', peoples: 1 }]);
  });

  it('measures the longest time without anything new', () => {
    const { peoples } = playWith((world) => {
      for (const people of world.civilisations) {
        people.technologies = world.tick < 40 * TICKS_PER_DAY ? ['flint_knapping'] : ['a', 'b'];
        people.research = { technology: null, done: people.research.done, next: null };
      }
    }, 50);
    expect(peoples[0]?.stall).toEqual({ from: 0, to: 41 });
  });

  it('that stops with a fault is kept up to that day', () => {
    const game = playWith((world) => {
      if (world.tick === 5 * TICKS_PER_DAY) throw new Error('No such <thing>');
    }, 30);
    expect(game).toMatchObject({ days: 5, fault: 'No such <thing>' });
    const summary = summarise([...games, game], data);
    expect(summary.faults).toEqual([{ seed: 3, day: 5, fault: 'No such <thing>' }]);
    expect(summaryText(summary, '', data)).toContain('World 3, day 5');
    expect(chartsOf(summary, data)).toContain('No such &#60;thing&#62;');
  });
});

describe('many games together', () => {
  it('give the same in any order', () => {
    const turned = [...games].reverse();
    expect(summarise(turned, data)).toEqual(summarise(games, data));
    expect(tablesOf(turned, data)).toEqual(tablesOf(games, data));
  });

  it('are counted by people', () => {
    const summary = summarise(games, data);
    expect(summary).toMatchObject({ games: 2, peoples: 4, faults: [] });
    const days = games.flatMap(({ peoples }) => peoples.map((each) => each.milestones.tools ?? 0));
    const tools = summary.milestones.find(({ id }) => id === 'tools');
    expect(tools).toMatchObject({ reached: 4, days: spreadOf(days) });
    expect(summary.years).toHaveLength(2);
  });

  it('spread values over their middle and their ends', () => {
    const values = Array.from({ length: 11 }, (_, i) => 10 - i);
    expect(spreadOf(values)).toEqual({ least: 0, low: 1, middle: 5, high: 9, most: 10 });
    expect(spreadOf([7])).toEqual({ least: 7, low: 7, middle: 7, high: 7, most: 7 });
    expect(spreadOf([])).toBeNull();
  });
});

describe('the files', () => {
  it('have every row as wide as its head', () => {
    for (const text of Object.values(tablesOf(games, data))) {
      const widths = text
        .trim()
        .split('\n')
        .map((line) => line.split(',').length);
      expect(widths.length).toBeGreaterThan(4);
      expect(new Set(widths).size).toBe(1);
    }
  });

  it('have whole charts, also without a single game', () => {
    for (const some of [games, []]) {
      const page = pageOf(summarise(some, data), 'Two <games>', data);
      expect(page).not.toMatch(/NaN|undefined|Infinity/);
      expect(page).toContain('Two &#60;games&#62;');
    }
  });

  it('have axes with round numbers that hold everything', () => {
    for (const most of [0, 0.4, 7, 20, 33, 999, 1001, 3561, 48000]) {
      const axis = axisFor(most);
      expect(axis.at(-1)).toBeGreaterThanOrEqual(most);
      expect(axis.length).toBeLessThanOrEqual(6);
      expect(axis.length).toBeGreaterThan(1);
    }
    expect(axisFor(3561)).toEqual([0, 1000, 2000, 3000, 4000]);
  });
});

describe('what can be asked', () => {
  it('is the usual game when nothing is typed', () => {
    const asked = askedFor([]);
    if (typeof asked === 'string') throw new Error(asked);
    expect(asked.seeds).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(asked.run).toMatchObject({ years: 20, settings: { size: 'medium', civilisations: 5 } });
  });

  it('is what every people chooses', () => {
    const asked = askedFor(['--choose', 'technology=high,food=0', '--games', '1', '--first', '9']);
    expect(asked).toMatchObject({ seeds: [9] });
    const choices = { focus: { technology: 'high' }, wayOfLife: { food: 0 } };
    expect(asked).toMatchObject({ run: { settings: { openings: Array(5).fill(choices) } } });
  });

  it.each([
    [['--size', 'tiny'], 'No such size'],
    [['--shape', 'round'], 'No such shape'],
    [['--games', '0'], '--games has to be'],
    [['--peoples', '99'], 'Too many peoples'],
    [['--name', '../x'], '--name can only'],
    [['--choose', 'food=7'], 'not allowed'],
    [['--choose', 'food='], 'not allowed'],
    [['--choose', 'luck=high'], 'not allowed'],
    [['--speed', '2'], '--speed'],
  ])('is refused with a reason: %s', (args, reason) => {
    expect(askedFor(args)).toContain(reason);
  });
});
