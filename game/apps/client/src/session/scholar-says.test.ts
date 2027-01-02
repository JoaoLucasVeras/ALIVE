import type { Reason, World } from '@alive/sim';
import { fx, startGame } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { DESIGN } from './design-data.ts';
import { viewWorld } from './player-view.ts';
import { learnedText, NOW_WE, scholarSayings, scholarStatus } from './scholar-says.ts';

/** A camp that wants to learn fire keeping, where so many people see to the goods for it. */
function wanting(reason: Partial<Reason> = {}, goods: World['stores'][number]['goods'] = []) {
  const world = startGame({ seed: 3, civilisations: 1, size: 'small' }, DESIGN);
  const [home] = world.settlements;
  const [civ] = world.civilisations;
  if (!home || !civ) throw new Error('no camp');
  civ.research.next = 'fire_keeping';
  home.store = 0;
  world.stores.push({ id: 0, goods });
  home.jobs = [{ kind: 'gather', resource: 'wood', workers: 2 }];
  home.reasons = [
    {
      ...{ goal: 'learning', cause: 'need', need: fx(0.6), score: fx(0.6), workers: 2 },
      ...{ days: null, building: null, waitsFor: ['wood'], ...reason },
    },
  ];
  const view = () => ({ ...viewWorld(world, 0, DESIGN), speed: 1 as const });
  const say = () => scholarSayings(view(), home).map(({ text }) => text);
  return { civ, home, say, status: () => scholarStatus(view()).text };
}

describe('what the Scholar says', () => {
  it('has words for everything people can learn, and for nothing else', () => {
    const offered = DESIGN.technologies.filter((row) => row.offered).map(({ id }) => id);
    expect(Object.keys(NOW_WE).sort()).toEqual(offered);
    expect(learnedText('fire_keeping')).toBe(
      'We have learned fire keeping, so our food spoils more slowly.',
    );
  });

  it('tells who sees to the goods, and why', () => {
    expect(wanting().say()).toEqual([
      'We want to learn fire keeping next, so two of us are fetching wood to learn it.',
    ]);
    expect(wanting({ cause: 'priority' }).say()).toEqual([
      'Technology is High and fire keeping comes next, so two of us are fetching wood to learn it.',
    ]);
    expect(wanting({ workers: 0 }).say()).toEqual([
      'Fire keeping waits for wood. Other work matters more now.',
    ]);
    expect(wanting({ waitsFor: [] }).say()).toEqual([]);
  });
});

describe('the line of the Scholar', () => {
  it('says how far people are, what is missing, and when they know it all', () => {
    const { civ, home, status } = wanting({}, [{ good: 'wood', amount: fx(3.2) }]);
    expect(status()).toBe('Fire keeping needs 7 more wood.');
    const enough = wanting({}, [{ good: 'wood', amount: fx(12) }]);
    expect(enough.status()).toBe('Fire keeping waits for wood.');
    civ.research = { technology: 'fire_keeping', done: fx(18.9), next: null };
    expect(status()).toBe('Fire keeping is 63% done.');
    civ.research = { technology: null, done: fx(0), next: null };
    expect(status()).toBe('We know all we can learn for now.');
    home.reasons = [];
    expect(status()).toBe('Getting ready for the first day.');
  });
});
