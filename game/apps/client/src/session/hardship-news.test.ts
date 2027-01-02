import type { Hardship } from '@alive/sim';
import { startGame, step, TICKS_PER_DAY, workedLand } from '@alive/sim';
import { describe, expect, it } from 'vitest';
import { AdvisorNews } from './advisor-news.ts';
import { StoreHistory } from './describe-stores.ts';
import { DESIGN } from './design-data.ts';
import { viewWorld } from './player-view.ts';

/** Plays a small world where a drought or flood strikes on a day, and keeps what the Steward said of it. */
function told({ kind, starts, ends }: Hardship, share = 1, reload?: number) {
  const calm = {
    ...DESIGN,
    defaults: {
      ...DESIGN.defaults,
      disasters: { ...DESIGN.defaults.disasters, quietYears: Infinity },
    },
  };
  const world = startGame({ seed: 5, civilisations: 1, size: 'small' }, calm);
  const [home] = world.settlements;
  if (!home) throw new Error('no camp');
  const near = workedLand(world, home, DESIGN);
  const regions = near.slice(0, Math.ceil(near.length * share)).sort((a, b) => a - b);
  world.events.push({ id: 0, kind, regions, starts, ends });
  const history = new StoreHistory();
  let news = new AdvisorNews();
  const said = new Map<number, [day: number, level: string, text: string]>();
  for (let day = 0; day < ends + 10; day++) {
    for (let i = 0; i < TICKS_PER_DAY; i++) {
      step(world, calm);
      if (i > 0) continue;
      const now = { ...viewWorld(world, 0, DESIGN), speed: 1 as const };
      history.note(day, now.stores);
      news.note(now, history, 'Ashvale');
      for (const { id, level, text } of news.messages) {
        if (/drought|rain|river|water/.test(text) && !said.has(id))
          said.set(id, [day, level, text]);
      }
    }
    if (day === reload) news = new AdvisorNews(structuredClone(news.kept));
  }
  return [...said.values()];
}

describe('the Steward tells about a drought', () => {
  const all = told({ kind: 'drought', starts: 90, ends: 105 });

  it('five days before, when it is here and when it is over, each at once and only once', () => {
    expect(all.map(([day, level]) => [day, level])).toEqual([
      [85, 'warning'],
      [90, 'warning'],
      [105, 'note'],
    ]);
  });

  it('with what it means, by the numbers of the design', () => {
    const [first = '', here = '', over = ''] = all.map(([, , text]) => text);
    expect(first).toMatch(
      /^It has not rained for weeks\. In about 5 days the land around us dries out/,
    );
    expect(here).toBe('The drought is here. The land around us gives no food until winter.');
    expect(over).toBe('It rains again. The land gives food again, as much as in any winter.');
  });

  it('says that it is only a part of the land where that is so', () => {
    const [, here] = told({ kind: 'drought', starts: 90, ends: 105 }, 0.4);
    expect(here?.[2]).toMatch(/Part of the land around us gives no food/);
  });

  it('a saved game goes on without telling it again', () => {
    expect(told({ kind: 'drought', starts: 90, ends: 105 }, 1, 92)).toEqual(all);
  });
});

it('the Steward tells about a flood, and what it leaves', () => {
  const all = told({ kind: 'flood', starts: 65, ends: 73 });
  expect(all.map(([day]) => day)).toEqual([60, 65, 74]);
  expect(all[1]?.[2]).toBe(
    'The river has flooded the land beside it. We find half as much food there until the water goes.',
  );
  // This camp has no farms yet.
  expect(all[2]?.[2]).toBe('The water is gone. It left rich soil.');
});
