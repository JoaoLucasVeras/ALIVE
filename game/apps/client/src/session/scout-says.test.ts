import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import type { FocusLevel, World } from '@alive/sim';
import { createScout, fx, startGame, step, TICKS_PER_DAY } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { AdvisorNews } from './advisor-news.ts';
import { describeGame } from './describe-game.ts';
import { viewWorld } from './player-view.ts';
import { backText, leftText, scoutSayings } from './scout-says.ts';
import type { WorldState } from './worker-session.ts';

const data = loadGameData(gameData);
const begin = (exploration: FocusLevel): World =>
  startGame(
    { seed: 3, civilisations: 1, size: 'small', openings: [{ focus: { exploration } }] },
    data,
  );
const see = (world: World): WorldState => ({ ...viewWorld(world, 0, data), speed: 1 });
const live = (world: World, days: number, news?: AdvisorNews): void => {
  for (let day = 0; day < days; day++) {
    for (let i = 0; i < TICKS_PER_DAY; i++) {
      step(world, data);
      if (i === 0) news?.note(see(world), undefined as never, 'Ashvale');
    }
  }
};
const ofPathfinder = (news: AdvisorNews): string[] =>
  news.messages.filter(({ advisor }) => advisor === 'Pathfinder').map(({ text }) => text);

describe('what the Pathfinder says of scouts', () => {
  it('tells when one leaves and what they saw', () => {
    const world = begin('normal');
    const news = new AdvisorNews();
    live(world, 80, news);
    const [back = '', left = ''] = ofPathfinder(news);
    expect(left).toMatch(/^A scout has gone to the [a-z-]+, to see what lies beyond/);
    expect(back).toMatch(/^Our scout is back after \d+ days and saw \d+ new regions/);
  });

  it('goes on from what was kept with a save', () => {
    const world = begin('normal');
    const news = new AdvisorNews();
    live(world, 30, news);
    expect(world.movers).toHaveLength(1);
    const again = new AdvisorNews(structuredClone(news.kept));
    live(world, 50, again);
    expect(ofPathfinder(again)[0]).toMatch(/^Our scout is back/);
  });

  it('says that High is the reason only when it is', () => {
    const world = see(begin('normal'));
    const scout = createScout(0, 0, world.start ?? 0);
    expect(leftText(world, { ...scout, cause: 'priority' })).toMatch(/^Exploration is High/);
    expect(leftText(world, scout)).not.toMatch(/High/);
  });

  it('names what nobody had seen before, and nothing else', () => {
    const world = begin('normal');
    const known = new Set(see(world).regions.flatMap((region) => region?.land.resources ?? []));
    live(world, 25);
    const scoutOut = () => world.movers.find((mover) => mover.kind === 'scout');
    while ((scoutOut()?.back ?? 0) - world.tick > 40) live(world, 1);
    const scout = scoutOut();
    const [home] = world.settlements;
    if (!scout || !home) throw new Error('nobody is out');
    const text = backText(see(world), home, scout, 28);
    const named = data.resources.filter(({ name }) => text.includes(name.toLowerCase()));
    const lies = new Set(scout.found.flatMap((id) => see(world).regions[id]?.land.resources ?? []));
    expect(named.length).toBeGreaterThan(0);
    for (const { id } of named) expect([known.has(id), lies.has(id)]).toEqual([false, true]);
    expect(backText(see(world), home, { ...scout, found: [] }, 1)).toBe(
      'Our scout is back after 1 day and saw nothing new.',
    );
  });

  it('says why nobody leaves once all land in reach is known', () => {
    const world = see(begin('normal'));
    expect(scoutSayings(world)).toEqual([]);
    const { civilisation } = world;
    const scouting = { left: 20, nothingNew: true };
    expect(scoutSayings({ ...world, civilisation: { ...civilisation, scouting } })).toHaveLength(1);
  });
});

it('the panels say who is out', () => {
  const world = begin('normal');
  live(world, 22);
  const game = describeGame(see(world));
  expect(game.advisors.Pathfinder.text).toMatch(/A scout is out\.$/);
  expect(game.settlements[0]?.others).toBe('4 are children and elders, and 1 is out scouting.');
  expect(world.settlements[0]?.people).toBeLessThan(fx(11));
});
