import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { cellAt, distance, idToCell } from '@alive/hex';
import type { World } from '@alive/sim';
import { startGame, step, TICKS_PER_DAY } from '@alive/sim';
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
