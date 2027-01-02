import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellAt, distance, idToCell } from '@alive/hex';
import type { World } from '@alive/sim';
import { FOG, newPlaces, sendSettlers, startGame, step, TICKS_PER_DAY } from '@alive/sim';
import { fx } from '@alive/data/fx';
import { describe, expect, it } from 'vitest';
import { viewWorld } from '../session/player-view.ts';
import { KnownMap } from './known-map.ts';
import { HEX_UNITS } from './map-units.ts';
import { ScoutsView } from './scouts-view.ts';
import { BLANK_ATLAS } from './sprites/blank-atlas.ts';

const data = loadGameData(gameData);
const begin = (seed: number): World => startGame({ seed, civilisations: 1, size: 'small' }, data);

describe('a scout on the map', () => {
  it.each([3, 7])('walks without a jump, near where the world has them (%i)', (seed) => {
    const world = begin(seed);
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    const view = new ScoutsView(known.map, BLANK_ATLAS);
    let before: { x: number; y: number } | undefined;
    let [seen, farthest] = [0, 0];
    for (let i = 0; i < 52 * TICKS_PER_DAY; i++) {
      step(world, data);
      const next = known.update(viewWorld(world, 0, data));
      if (next) view.update(next);
      view.showDay(world.tick / TICKS_PER_DAY);
      view.prepare(() => true);
      view.animate(i / 10, 0.1);
      const [at] = view.places;
      const [scout] = world.movers;
      expect(at === undefined).toBe(scout === undefined);
      if (at && before) farthest = Math.max(farthest, Math.hypot(at.x - before.x, at.y - before.y));
      if (at && scout) {
        seen += 1;
        // The way around a tent or a mountain may cut a corner of the region beside it.
        const cell = cellAt({ x: at.x * HEX_UNITS, y: at.y * HEX_UNITS });
        const away = [scout.region, scout.to].map((id) => distance(idToCell(world.size, id), cell));
        expect(Math.min(...away)).toBeLessThanOrEqual(1);
      }
      before = at;
    }
    expect(seen).toBeGreaterThan(20 * TICKS_PER_DAY);
    // A region is 97 wide and takes two days, so 2.4 in each tick. A winding way is somewhat longer.
    expect(farthest).toBeLessThan(6);
  });
});

describe('settlers on the map', () => {
  it('are ten who leave the store one after another and stay together on the way', () => {
    const world = begin(3);
    step(world, data);
    for (const { fog } of world.regions) fog[0] ||= FOG.seen;
    const [home] = world.settlements;
    const [store] = world.stores;
    if (!home || !store) throw new Error('no home');
    home.people = fx(70);
    store.goods = [{ good: 'berries', amount: fx(400) }];
    const [goal] = newPlaces(world, { civ: 0, from: home.regions[0] ?? 0 }, data);
    if (!goal) throw new Error('no land');
    sendSettlers(world, home, goal, 'priority', data);
    const known = new KnownMap(viewWorld(world, 0, data), 'Ashvale');
    const view = new ScoutsView(known.map, BLANK_ATLAS);
    const many: number[] = [];
    const wide: number[] = [];
    let before: { x: number; y: number }[] = [];
    let farthest = 0;
    for (let i = 0; world.movers.some(({ kind }) => kind === 'settlers'); i++) {
      view.showDay(world.tick / TICKS_PER_DAY);
      view.prepare(() => true);
      view.animate(i / 10, 0.1);
      const now = view.places;
      many.push(now.length);
      const [first] = now;
      if (first)
        wide.push(Math.max(...now.map(({ x, y }) => Math.hypot(x - first.x, y - first.y))));
      now.forEach(({ x, y }, one) => {
        const old = before[one];
        if (old) farthest = Math.max(farthest, Math.hypot(x - old.x, y - old.y));
      });
      before = now;
      step(world, data);
      const next = known.update(viewWorld(world, 0, data));
      if (next) view.update(next);
    }
    expect(many[0]).toBeLessThan(10);
    expect(many).toEqual([...many].sort((a, b) => a - b));
    expect(many.at(-1)).toBe(10);
    expect(Math.max(...wide)).toBeLessThan(80);
    // Nobody jumps when they come to the next region.
    expect(farthest).toBeLessThan(14);
    view.update(known.map);
    expect(view.places).toEqual([]);
    // Drawn frame by frame, slow on a busy computer.
  }, 30_000);
});
