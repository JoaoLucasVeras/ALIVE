import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import type { FocusLevel, World } from '@alive/sim';
import { FOG, fx, startGame, step, TICKS_PER_DAY } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { AdvisorNews } from './advisor-news.ts';
import { describeGame } from './describe-game.ts';
import { viewWorld } from './player-view.ts';
import {
  foundedText,
  roadBegunText,
  roadSayings,
  settlerSayings,
  turnedBackText,
} from './settler-says.ts';
import type { WorldState } from './worker-session.ts';

const data = loadGameData(gameData);
const see = (world: World): WorldState => ({ ...viewWorld(world, 0, data), speed: 1 });
/** A village of 65 that knows its land and has plenty. */
function village(expansion: FocusLevel): World {
  const openings = [{ focus: { expansion } }];
  const world = startGame({ seed: 3, civilisations: 1, size: 'small', openings }, data);
  live(world, 2);
  for (const { fog } of world.regions) fog[0] ||= FOG.seen;
  const [home] = world.settlements;
  const [store] = world.stores;
  if (!home || !store) throw new Error('no home');
  Object.assign(home, { tier: 'village', people: fx(65) });
  home.buildings = [...Array.from({ length: 16 }, () => 'house'), 'knappers_hut', 'storehouse'];
  const more = { berries: 150, flint_tools: 40, game: 150, stone: 60, wood: 60 };
  store.goods = Object.entries(more).map(([good, amount]) => ({ good, amount: fx(amount) }));
  return world;
}
function live(world: World, days: number, news?: AdvisorNews): void {
  for (let day = 0; day < days; day++) {
    for (let i = 0; i < TICKS_PER_DAY; i++) {
      step(world, data);
      if (i === 0) news?.note(see(world), undefined as never, 'Ashvale');
    }
  }
}
const ofPathfinder = (news: AdvisorNews): string[] =>
  news.messages.filter(({ advisor }) => advisor === 'Pathfinder').map(({ text }) => text);

describe('what the Pathfinder says of settlers and roads', () => {
  it('tells when they leave and arrive, and when the road is ready', () => {
    const world = village('high');
    let news = new AdvisorNews();
    news.note(see(world), undefined as never, 'Ashvale');
    live(world, 4, news);
    // A save on the way changes nothing.
    news = new AdvisorNews(structuredClone(news.kept));
    const ready = (): boolean => ofPathfinder(news).some((text) => text.endsWith('one store now.'));
    for (let day = 0; day < 110 && !ready(); day++) live(world, 1, news);
    const told = ofPathfinder(news).reverse().join('\n');
    const camp = world.settlements[1]?.name ?? '';
    const order = [
      'Expansion is High, so ten of us have left to found a new camp in the ',
      `Ten settlers have founded ${camp} in the `,
      `The road to ${camp} is ready, so we share one store now.`,
    ].map((text) => told.indexOf(text));
    expect(Math.min(...order)).toBeGreaterThanOrEqual(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const { text } of news.messages) {
      expect(text).not.toMatch(/undefined|NaN/);
      expect(text.length).toBeLessThan(120);
    }
    // A whole season of days, slow on a busy computer.
  }, 30_000);

  it('counts those who are on the way as people, and the panels say they are out', () => {
    const world = village('high');
    live(world, 2);
    const game = describeGame(see(world));
    expect(game.walking).toBe(10);
    expect(game.advisors.Pathfinder.text).toMatch(/Settlers are on the way\.$/);
    expect(describeGame(see(village('low'))).walking).toBeUndefined();
  });

  it('says what would make them go, but not on Low', () => {
    const waits = (level: FocusLevel): string[] => {
      const world = village(level);
      live(world, 1);
      return settlerSayings(see(world)).map(({ text }) => text);
    };
    expect(waits('normal')).toEqual([
      expect.stringMatching(/^There is good land for a new camp in the [a-z-]+\. If you set/),
    ]);
    expect(waits('low')).toEqual([]);
  });

  it('gives each reason for waiting in one plain sentence', () => {
    const world = see(village('high'));
    const { civilisation } = world;
    const say = (waits: typeof civilisation.settling.waits): string | undefined => {
      const settling = { left: null, region: 40, waits };
      return settlerSayings({ ...world, civilisation: { ...civilisation, settling } })[0]?.text;
    };
    expect(say('places')).toMatch(/^As a band we hold only two places well, so nobody/);
    expect(say('food')).toMatch(/but first we need more food\.$/);
    expect(say('danger')).toBe(say('food'));
    expect(say('land')).toMatch(/within 20 days on foot\.$/);
    expect([say('pause'), say(null)]).toEqual([undefined, undefined]);
    for (const waits of ['places', 'food', 'land'] as const) {
      expect(say(waits)?.length).toBeLessThan(120);
    }
    expect(turnedBackText('Ashvale')).toMatch(/they live in Ashvale now\.$/);
  });

  it('says who lays a road, and that it waits for stone', () => {
    const world = village('high');
    for (let i = 0; i < 60 && !world.settlements.some(({ road }) => road); i++) live(world, 1);
    const home = world.settlements.find(({ road }) => road);
    const [, camp] = world.settlements;
    if (!home?.road || !camp) throw new Error('no road');
    home.road.work = fx(0);
    home.jobs = [];
    const [reason] = home.reasons;
    if (!reason) throw new Error('no reason');
    home.reasons = [{ ...reason, goal: 'road', workers: 0, waitsFor: ['stone'] }];
    expect(roadSayings(world.settlements, home)[0]).toMatchObject({
      text: `The road to ${camp.name} waits for stone. Each region of it takes 2.`,
      waits: true,
    });
    home.jobs = [{ kind: 'road', workers: 5 }];
    expect(roadSayings(world.settlements, home)[0]?.text).toMatch(
      new RegExp(
        `^Five of us are laying the road to ${camp.name}, with \\d more regions to go\\.$`,
      ),
    );
    expect(roadBegunText(camp.name)).toMatch(/so we are laying a road there\./);
    expect(foundedText(see(world), camp)).toBe(`Ten settlers have founded ${camp.name}.`);
  });
});
