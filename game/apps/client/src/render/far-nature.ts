import type { Point } from '@alive/hex';
import { regionsAround } from './changes.ts';
import { luckOf } from './dress.ts';
import { centre, HEX_WIDTH } from './map-units.ts';
import type { Wild } from './nature.ts';
import { forestLeft, isDry } from './nature.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';

/** How far apart the groves of a forest are. */
const GROVE_GAP = 47;
/** Groves keep this far inside their forest, and other things this far from a river. */
const INSIDE = 7;
const GROVE_FROM_RIVER = 26;
const FROM_RIVER = 17;

interface Spot extends Point {
  /** Luck of its own, twice. */
  a: number;
  b: number;
}

/**
 * What stands on a region seen from far away: fewer and larger drawings, of its main ground only.
 * Forests are groves of three trees on a loose grid over the whole map, so that a forest looks the
 * same across the borders of its regions.
 */
export function farNatureOf(
  region: SampleRegion,
  map: SampleMap,
  toRiver: (at: Point) => number,
): Wild[] {
  const { cell, terrain, climate, rivers = [] } = region;
  if (!terrain || terrain === 'water') return [];
  const { x, y } = centre(cell);
  let drawn = 0;
  const random = (): number => luckOf(cell.col, cell.row, ++drawn + 10);
  const near = (width: number, height: number): Point => ({
    x: x + (random() - 0.5) * width,
    y: y + (random() - 0.5) * height,
  });
  const usual = climate === 'cold' || terrain === 'tundra' ? 'snowTree' : 'tree';
  const wild: Wild[] = [];
  /** Adds something small, unless a river is in the way. */
  const add = (kind: Wild['kind'], at: Point, size: number): void => {
    if (toRiver(at) > FROM_RIVER) wild.push({ kind, x: at.x, y: at.y, size });
  };
  const addPeak = (kind: 'hill' | 'mountain', at: Point, size: number): void =>
    void wild.push(...besideRivers({ kind, ...at, size }, { x, y }, toRiver));

  switch (terrain) {
    case 'forest': {
      const left = forestLeft(region);
      for (const { x: gx, y: gy, a, b } of groveSpots(region, map)) {
        // A forest that is cut loses whole groves, and then stands as single ones.
        if (luckOf(Math.round(gx), Math.round(gy), 5) >= left) continue;
        if (toRiver({ x: gx, y: gy }) <= GROVE_FROM_RIVER) {
          add(usual, { x: gx, y: gy }, 1.3 + b * 0.3);
          continue;
        }
        const size = 1.42 + b * 0.36;
        add(usual, { x: gx, y: gy - 6 }, size * 1.1);
        add(usual, { x: gx - 13, y: gy + 2 }, size * 0.86);
        add(usual, { x: gx + 13, y: gy + 3 }, size * (0.76 + a * 0.08));
      }
      break;
    }
    case 'mountain': {
      const around = regionsAround(map, cell).filter((other) => other?.terrain === terrain);
      // Mountains in the middle of a range are the highest.
      const size = (1.9 + around.length * 0.1) * (0.94 + random() * 0.2);
      addPeak('mountain', { x: x - 6 + random() * 14, y: y + 16 + random() * 10 }, size);
      break;
    }
    case 'hills':
      addPeak(
        'hill',
        { x: x - 18 + random() * 10, y: y - 16 + random() * 8 },
        1.3 + random() * 0.35,
      );
      addPeak(
        'hill',
        { x: x + 14 + random() * 12, y: y + 20 + random() * 8 },
        1.3 + random() * 0.4,
      );
      if (random() > 0.55) add(usual, { x: x + 30 - random() * 60, y: y + 24 }, 1);
      break;
    case 'plains':
    case 'tundra':
    case 'wetland': {
      if (random() > 0.66) {
        const at = near(50, 44);
        const trees = 1 + Math.floor(random() * 3);
        for (let i = 0; i < trees; i++) {
          add(usual, { x: at.x + i * 11 - 6, y: at.y + (i % 2) * 7 - 6 }, 0.9 + random() * 0.35);
        }
      }
      if (terrain === 'wetland') for (let i = 0; i < 3; i++) add('reeds', near(66, 60), 1.15);
      break;
    }
    case 'desert': {
      if (random() > 0.4) add('dune', near(44, 50), 1.2 + random() * 0.6);
      if (random() > (rivers.length > 0 ? 0.5 : 0.92)) {
        const at = near(50, 40);
        add('palm', at, 1.5);
        add('palm', { x: at.x + 12, y: at.y + 6 }, 1.15);
      }
    }
  }
  return wild;
}

/** The points of a loose grid over the whole map that lie in this region. */
function groveSpots({ cell, terrain }: SampleRegion, map: SampleMap): Spot[] {
  const { x, y } = centre(cell);
  const around = regionsAround(map, cell);
  const high = GROVE_GAP * 0.8;
  const spots: Spot[] = [];
  /** How far a point is inside each edge. */
  const inside = (at: Point): number[] =>
    around.map((_, edge) => {
      const angle = (edge * Math.PI) / 3;
      return HEX_WIDTH / 2 - ((at.x - x) * Math.cos(angle) + (at.y - y) * Math.sin(angle));
    });
  for (let row = Math.floor((y - 80) / high); row <= (y + 80) / high; row++) {
    for (let col = Math.floor((x - 80) / GROVE_GAP) - 1; col <= (x + 80) / GROVE_GAP; col++) {
      const at = {
        x: (col + (row & 1) * 0.5 + (luckOf(col, row, 1) - 0.5) * 0.5) * GROVE_GAP,
        y: (row + (luckOf(col, row, 2) - 0.5) * 0.5) * high,
      };
      const kept = inside(at).every(
        (deep, edge) => deep > (around[edge]?.terrain === terrain ? 0 : INSIDE),
      );
      if (kept) spots.push({ ...at, a: luckOf(col, row, 3), b: luckOf(col, row, 4) });
    }
  }
  return spots;
}

/** Moves a hill or mountain towards the middle, or makes it smaller, until it covers no river. */
function besideRivers(peak: Wild, middle: Point, toRiver: (at: Point) => number): Wild[] {
  for (const part of [1, 0.85, 0.7, 0.55, 0.42, 0.3]) {
    const size = peak.size * part;
    // The foot of a smaller one is higher up, so this keeps it in the middle of the region.
    const home = { x: middle.x, y: middle.y + 11 * size };
    for (const pull of [0, 0.35, 0.7, 1]) {
      const moved = {
        ...peak,
        size,
        x: peak.x + (home.x - peak.x) * pull,
        y: peak.y + (home.y - peak.y) * pull,
      };
      if (isDry(moved, toRiver)) return [moved];
    }
  }
  return [];
}
