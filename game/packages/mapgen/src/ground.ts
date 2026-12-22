import type { Fx } from '@alive/data/fx';
import { SCALE } from '@alive/data/fx';
import type { RngStream } from '@alive/data/rng';
import { int } from '@alive/data/rng';
import type { Climate } from './climate.ts';
import type { Grid } from './grid.ts';
import { across, NONE } from './grid.ts';
import type { Heights } from './heights.ts';
import { HILLS, MOUNTAINS } from './heights.ts';
import type { Terrain, TerrainShare } from './land.ts';
import { noise } from './noise.ts';
import type { Shape } from './shape-land.ts';

/** Patches come in steps of a twentieth of a region. */
const STEP = SCALE / 20;
/** Wetland lies on the lower part of a land, in thousandths of its regions. */
const LOWLAND = 480;

/** What grows at a place, whatever its height. `green` is luck from 0 to 1000, alike nearby. */
function growsHere({ temperature, rainfall }: Climate, green: number): Terrain {
  switch (temperature) {
    case 'cold':
      return rainfall === 'wet' || (rainfall === 'medium' && green > 560) ? 'forest' : 'tundra';
    case 'mild':
      if (rainfall === 'medium') return green > 520 ? 'forest' : 'plains';
      return rainfall === 'wet' ? 'forest' : 'plains';
    case 'warm':
      if (rainfall === 'dry') return 'desert';
      return rainfall === 'wet' && green > 420 ? 'forest' : 'plains';
    case 'tropical':
      if (rainfall === 'dry') return green > 480 ? 'plains' : 'desert';
      return rainfall === 'wet' || green > 560 ? 'forest' : 'plains';
  }
}

/** The kinds of ground in every region: the main one, and up to two patches of what is near. */
export function makeGround(
  grid: Grid,
  { lands, lake }: Shape,
  { rank }: Heights,
  climate: readonly Climate[],
  rivers: readonly (readonly number[])[],
  luck: RngStream,
): TerrainShare[][] {
  const green = noise(grid, luck, 5);
  const besideWater = (id: number): boolean => {
    if ((rivers[id]?.length ?? 0) > 0) return true;
    return [0, 1, 2, 3, 4, 5].some((side) => {
      const other = across(grid, id, side);
      return other !== NONE && lands[other] === NONE;
    });
  };

  const grows = climate.map((here, id) => growsHere(here, green[id] ?? 0));
  const main = grows.map((plants, id): Terrain => {
    if (lands[id] === NONE) return lake[id] === 1 ? 'lake' : 'sea';
    const height = rank[id] ?? 0;
    if (height < MOUNTAINS) return 'mountain';
    if (height < HILLS) return 'hills';
    const { temperature, rainfall } = climate[id] as Climate;
    const soaked = rainfall === 'wet' && temperature !== 'cold' && height > LOWLAND;
    return soaked && besideWater(id) && (green[id] ?? 0) < 530 ? 'wetland' : plants;
  });

  return main.map((terrain, id) => {
    const whole = [{ terrain, share: SCALE as Fx }];
    if (lands[id] === NONE) return whole;
    // What would grow here without the hills comes first, then what the neighbours are.
    const near = [grows[id] as Terrain];
    const first = int(luck, 6);
    for (let turn = 0; turn < 6; turn++) {
      const other = across(grid, id, (first + turn) % 6);
      if (other !== NONE && lands[other] !== NONE) near.push(main[other] as Terrain);
    }
    const patches = [...new Set(near)].filter((kind) => kind !== terrain).slice(0, int(luck, 3));
    const shares = patches.map(() => STEP * (1 + int(luck, 5))).sort((a, b) => b - a);
    const rest = shares.reduce((left, share) => left - share, SCALE);
    return [
      { terrain, share: rest as Fx },
      ...patches.map((kind, i) => ({ terrain: kind, share: shares[i] as Fx })),
    ];
  });
}
