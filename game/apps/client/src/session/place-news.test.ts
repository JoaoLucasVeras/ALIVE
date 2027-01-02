import type { Settlement, World } from '@alive/sim';
import { fx, openStore, putIn, startGame, step, TICKS_PER_DAY } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { AdvisorNews } from './advisor-news.ts';
import { StoreHistory } from './describe-stores.ts';
import { DESIGN } from './design-data.ts';
import { placeNews, placeNow } from './place-news.ts';
import { viewWorld } from './player-view.ts';
import { roleGives, roleName } from './role-words.ts';

/** A camp that lacks only some food to be a village. World 3 is a land of plains. */
function play(food = 130) {
  const world: World = startGame({ seed: 3, civilisations: 1, size: 'small' }, DESIGN);
  const [home] = world.settlements;
  const [civ] = world.civilisations;
  if (!home || !civ) throw new Error('no camp');
  const houses = Array.from({ length: 9 }, () => 'house');
  const farms = Array.from({ length: 5 }, () => 'farm');
  Object.assign(home, {
    people: fx(50),
    buildings: ['storehouse', 'knappers_hut', ...houses, ...farms],
  });
  civ.technologies.push('agriculture');
  for (const good of ['wild_grain', 'berries', 'game']) {
    if (!home.store && home.store !== 0) openStore(world, home);
    const [store] = world.stores;
    if (store) putIn(store, good, fx(food));
  }
  const [store] = world.stores;
  if (store) putIn(store, 'flint_tools', fx(60));
  let news = new AdvisorNews();
  const history = new StoreHistory();
  const all = new Set<string>();
  const pass = (days: number): void => {
    for (let day = 0; day < days; day++) {
      for (let tick = 0; tick < TICKS_PER_DAY; tick++) step(world, DESIGN);
      const view = { ...viewWorld(world, 0, DESIGN), speed: 1 as const };
      news.note(view, history, 'Ashvale');
      for (const { text } of news.messages) all.add(text);
    }
  };
  const load = (): void => void (news = new AdvisorNews(structuredClone(news.kept)));
  return { home, civ, pass, load, said: () => [...all] };
}

describe('what the Steward tells of a village', () => {
  it('that people save food to become one, and then that they are', () => {
    const { pass, said, home } = play(70);
    pass(60);
    expect(home.tier).toBe('village');
    const text = said().join(' ');
    expect(text).toMatch(/With food for 15 days we become a village, so .+ gathering more\./);
    expect(text).toContain(
      'We are a village now. Plains lie all around us, so we turn to farming.',
    );
  });

  it('that a priority changes what it is good at, also after loading', () => {
    const { pass, load, said, civ } = play();
    pass(40);
    civ.focus.technology = 'high';
    load();
    pass(32);
    expect(said()).toContain('Technology is High, so we turn to learning. That takes a year.');
    pass(61);
    expect(said()).toContain('We have turned to learning.');
  });

  it('that it stays with what it has when the priority goes back', () => {
    const { pass, said, civ } = play();
    pass(40);
    civ.focus.technology = 'high';
    pass(32);
    civ.focus.technology = 'normal';
    pass(32);
    expect(said()).toContain('Technology is as it was, so we stay with farming.');
  });
});

it('tells nothing while nothing changes', () => {
  const home = {
    tier: 'village',
    roles: ['timber'],
    newRole: null,
    regions: [7],
  } as unknown as Settlement;
  const { civ } = play();
  expect(placeNews(home, placeNow(home), civ)).toBeUndefined();
});

it('has words for every role in the design data', () => {
  for (const { id, name } of DESIGN.roles) {
    expect(roleName(id)).toBe(name);
    expect(roleGives(id)).toMatch(/^[A-Z0-9].* \d+% (more|faster).*\.$/);
  }
});
