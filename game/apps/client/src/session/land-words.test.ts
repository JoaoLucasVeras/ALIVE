import type { Settlement, World } from '@alive/sim';
import { createSettlement, fx, startGame } from '@alive/sim';
import { neighbourIds } from '@alive/hex';
import { describe, expect, it } from 'vitest';
import { AdvisorNews } from './advisor-news.ts';
import { StoreHistory } from './describe-stores.ts';
import { DESIGN } from './design-data.ts';
import { describeLand, landSayings, pathfinderStatus, spreadText } from './land-words.ts';
import { viewWorld } from './player-view.ts';

/** A place with this much changed, and plains all around it. */
function place(change: Partial<Settlement> = {}, terrain: 'plains' | 'sea' = 'plains') {
  const world: World = startGame({ seed: 3, civilisations: 1, size: 'small' }, DESIGN);
  const [home] = world.settlements;
  if (!home) throw new Error('no camp');
  const around = neighbourIds(world.size, home.regions[0] ?? 0);
  for (const id of around) {
    const land = world.regions[id];
    if (land) land.mix = [{ terrain, share: fx(1) }];
  }
  Object.assign(home, change);
  const view = () => ({ ...viewWorld(world, 0, DESIGN), speed: 1 as const });
  const all = () => {
    const now = view();
    return {
      ...describeLand(now, home),
      said: landSayings(now, home).map(({ text }) => text),
      status: pathfinderStatus(now).text,
    };
  };
  return { world, home, around, view, all };
}
const SLOWER = 'More people than room, so it grows half as fast.';
const FULL = (room: number) =>
  `Our land has room for ${room} people and we are more, so we grow half as fast.`;

describe('what is told of the land of a place', () => {
  it('how many more there is room for', () => {
    expect(place().all()).toEqual({
      ...{ room: 100, crowded: false, words: 'Its land has room for 90 more.' },
      ...{ said: [], status: '1 region, room for 90 more.' },
    });
    expect(place({ people: fx(100.5) }).all()).toMatchObject({
      ...{ crowded: false, words: 'Its land is full.', status: '1 region, all full.' },
    });
  });

  it('how long a new region takes', () => {
    const spreading = { tier: 'village', people: fx(101) } as const;
    expect(place({ ...spreading, spreadDays: 4 }).all()).toEqual({
      ...{ room: 100, crowded: false, words: 'It spreads to new land in 6 days.' },
      ...{ spreading: 0.4, said: [], status: 'New land in 6 days.' },
    });
    expect(place({ ...spreading, spreadDays: 9 }).all().words).toBe(
      'It spreads to new land in 1 day.',
    );
  });

  it('that a tribe waits until the land beside it is its own', () => {
    const { world, all, view } = place({ tier: 'village', people: fx(101) });
    expect(view().civilisation.stage).toBe('band');
    expect(all().crowded).toBe(false);
    const [people] = world.civilisations;
    if (people) people.stage = 'tribe';
    expect(all()).toEqual({
      ...{ room: 100, crowded: true, words: `${SLOWER} The land beside it is not yours yet.` },
      said: [`${FULL(100)} The land beside us is not ours yet.`],
      status: 'Our land is too small for all of us.',
    });
  });

  it('why it is crowded, and what would help', () => {
    const status = 'Our land is too small for all of us.';
    expect(place({ people: fx(120) }).all()).toEqual({
      ...{ room: 100, crowded: true, words: `${SLOWER} As a village it can take more land.` },
      ...{ said: [`${FULL(100)} As a village we can take more land.`], status },
    });
    const boxedIn = place({ tier: 'village', people: fx(120) }, 'sea').all();
    expect(boxedIn.words).toBe(`${SLOWER} No land beside it is free.`);
    expect(boxedIn.said).toEqual([`${FULL(100)} No land beside us is free.`]);
    const { home, around, all } = place({ tier: 'city', people: fx(701) });
    home.regions.push(...around);
    expect(all()).toMatchObject({
      words: `${SLOWER} No place gets larger than this.`,
      said: [`${FULL(700)} No place gets larger than ours.`],
    });
  });

  it('which regions stand empty after a famine', () => {
    const { home, around, all } = place({ tier: 'town', people: fx(90) });
    home.regions.push(around[0] ?? 0);
    expect(all().words).toBe('1 region stands empty. It fills again first.');
    home.regions.push(around[1] ?? 0);
    expect(all().words).toBe('2 regions stand empty. They fill again first.');
  });

  it('that of the place with the least room', () => {
    const { world, around, all } = place();
    const other = createSettlement(1, 0, around[0] ?? 0);
    world.settlements.push({ ...other, people: fx(60) });
    expect(all().status).toBe('1 region, room for 40 more.');
  });
});

it('tells where a place has spread to, by the map', () => {
  const ways = ['east', 'south-east', 'south-west', 'west', 'north-west', 'north-east'];
  ways.forEach((way, i) => {
    const { home, around, view } = place();
    home.regions.push(around[i] ?? 0);
    expect(spreadText(view(), home)).toBe(
      `We have spread to the plains in the ${way}. Our land has room for 200 people now.`,
    );
  });
});

it('the Pathfinder tells at once that a place has spread, and once that it is crowded', () => {
  const { world, home, around, view } = place({ tier: 'village', people: fx(150) });
  const news = new AdvisorNews();
  const history = new StoreHistory();
  const said = (day: number) => {
    world.tick = day * 20 + 1;
    news.note(view(), history, 'Ashvale');
    return news.messages.filter(({ advisor }) => advisor === 'Pathfinder');
  };
  expect(said(1)).toEqual([]);
  home.regions.push(around[0] ?? 0);
  expect(said(2)).toMatchObject([{ level: 'note', place: { name: 'Ashvale' } }]);
  home.people = fx(201);
  for (let day = 3; day < 80; day++) said(day);
  const all = said(80);
  expect(all).toHaveLength(2);
  expect(all[0]).toMatchObject({ level: 'warning' });
  expect(all[0]?.text).toBe(`${FULL(200)} As a town we can take more land.`);
});
