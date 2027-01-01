import type { Point } from '@alive/hex';
import { centre, RADIUS } from './map-units.ts';
import type { PlacedPatch } from './patches.ts';
import { area, HEX_AREA } from './patches.ts';
import type { SampleRegion, Terrain } from './sample-map.ts';
import { cosmeticRandom } from './sample-map.ts';

/** What nature puts on the land. How each kind looks is in `dress.ts`. */
export interface Wild extends Point {
  kind: 'tree' | 'snowTree' | 'palm' | 'reeds' | 'grass' | 'hill' | 'mountain' | 'dune';
  size: number;
}

/** What nature has to know about the land around the things it places. */
export interface Ground {
  patches: readonly PlacedPatch[];
  /** How far a point is from the middle of the nearest river. */
  toRiver: (at: Point) => number;
  /** Reeds grow in wetland. Mockup 0.1, which has only its valley, has none. */
  reeds: boolean;
}

/** Trees in a region that is all forest, as in the mockup. */
const FOREST = 22;
/** How far trees keep from the middle of a river, so that no crown reaches over the water. */
const TREE_FROM_RIVER = 17;
/** Grass, and the foot and top of a hill, may come closer. Half of the widest river is 6. */
const EDGE_FROM_RIVER = 8;

/** How many trees of a full forest still stand. The last one goes with the last of the wood. */
export const treesLeft = ({ wood = 1 }: SampleRegion, trees = FOREST): number =>
  Math.ceil(Math.min(1, Math.max(0, wood)) * trees - 1e-9);
/** The same as a part of the whole forest, in steps of one tree. */
export const forestLeft = (region: SampleRegion): number => treesLeft(region) / FOREST;

/**
 * What grows and stands on a region, seen from near. What belongs to the main ground has the
 * mockup's sizes, places and order of random numbers. So where a region is all one ground, a tree
 * stands where the mockup has it. Everything stands on its own kind of ground.
 */
export function natureOf(
  region: SampleRegion,
  ground: Ground,
): { grass: Wild[]; standing: Wild[] } {
  const { cell, terrain, climate } = region;
  if (!terrain || terrain === 'water') return { grass: [], standing: [] };
  const { patches, toRiver } = ground;
  const random = cosmeticRandom(cell.col * 7919 + cell.row * 104729 + 3);
  const { x, y } = centre(cell);
  const scatter = (reach: number, flat = 1): Point => {
    const angle = random() * 6.283;
    const away = Math.sqrt(random()) * RADIUS * reach;
    return { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away * flat };
  };
  const usual = climate === 'cold' ? 'snowTree' : 'tree';
  const desertTrees = (region.rivers ?? []).length > 0 ? 0.2 : 0.78;

  const trees: Wild[] = [];
  const tree = (at: Point, radius: number, kind: Wild['kind'] = usual): void =>
    void trees.push({ kind, ...at, size: radius / 8 });
  if (terrain === 'forest') {
    for (let i = 0; i < FOREST; i++) tree(scatter(0.78, 0.9), 5 + random() * 3);
    trees.length = treesLeft(region);
  }
  for (let i = 0; i < 3; i++) {
    if (terrain === 'plains' || terrain === 'wetland') {
      if (random() > 0.4) tree(scatter(0.7), 4 + random() * 2);
    } else if (terrain === 'tundra') {
      if (random() > 0.55) tree(scatter(0.7), 4 + random() * 2, 'snowTree');
    } else if (terrain === 'desert') {
      if (random() > desertTrees) tree(scatter(0.7), 6 + random() * 2, 'palm');
    }
  }
  if (terrain === 'wetland' && ground.reeds) {
    for (let i = 0; i < 3; i++) tree(scatter(0.7), 5, 'reeds');
  }
  const tufts = Array.from({ length: 10 }, () => scatter(0.8));
  const peaks: Wild[] = [];
  for (let i = 0; i < 3; i++) {
    if (terrain === 'mountain') {
      const at = { x: x - 20 + i * 18 + random() * 6, y: y + 8 - random() * 10 };
      peaks.push({ kind: 'mountain', ...at, size: (16 + random() * 8) / 20 });
    }
    if (terrain === 'hills') {
      const at = { x: x - 22 + i * 20 + random() * 6, y: y + 6 + random() * 8 };
      peaks.push({ kind: 'hill', ...at, size: (12 + random() * 5) / 20 });
    }
  }

  const free = (at: Point, room: number, kind: Terrain): boolean =>
    toRiver(at) > room && groundAt(at, terrain, patches) === kind;
  const grass =
    terrain === 'plains' ? tufts.filter((at) => free(at, EDGE_FROM_RIVER, terrain)) : [];
  const standing = [
    ...peaks.flatMap((peak) => settle(peak, region, ground)),
    ...trees.filter((each) => free(each, TREE_FROM_RIVER, terrain)).sort((a, b) => a.y - b.y),
  ];
  for (const patch of patches) {
    const inPatch = natureOfPatch(region, patch, ground);
    grass.push(...inPatch.grass);
    standing.push(...inPatch.standing);
  }
  // Where grounds meet, what is farther back stands behind.
  if (patches.length > 0) standing.sort((a, b) => a.y - b.y);
  return {
    grass: grass.map((at) => ({ kind: 'grass', x: at.x, y: at.y, size: 1 })),
    standing,
  };
}

function natureOfPatch(
  region: SampleRegion,
  { terrain, shape }: PlacedPatch,
  { patches, toRiver, reeds }: Ground,
): { grass: Point[]; standing: Wild[] } {
  const { cell, climate } = region;
  const random = cosmeticRandom(
    cell.col * 3571 + cell.row * 9241 + terrain.charCodeAt(0) * 389 + 31,
  );
  const share = Math.abs(area(shape)) / HEX_AREA;
  const xs = shape.map(({ x }) => x);
  const ys = shape.map(({ y }) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const free = (at: Point, room: number): boolean =>
    toRiver(at) > room && isIn(at, shape) && groundAt(at, terrain, patches) === terrain;
  /** Tries a few places in the patch. Beside a river there may be no room. */
  const somewhere = (room: number): Point[] => {
    for (let i = 0; i < 8; i++) {
      const at = { x: left + random() * wide, y: top + random() * high };
      if (free(at, room)) return [at];
    }
    return [];
  };
  const several = (count: number, room: number): Point[] =>
    Array.from({ length: count }, () => somewhere(room)).flat();
  const plant = (kind: Wild['kind'], count: number, least: number, more: number): Wild[] =>
    several(count, TREE_FROM_RIVER).map((at) => ({
      kind,
      ...at,
      size: (least + random() * more) / 8,
    }));
  const usual = climate === 'cold' ? 'snowTree' : 'tree';
  const none = { grass: [], standing: [] };
  switch (terrain) {
    case 'forest': {
      const full = plant(usual, Math.max(2, Math.round(FOREST * share)), 5, 3);
      return { ...none, standing: full.slice(0, treesLeft(region, full.length)) };
    }
    case 'plains':
      return {
        grass: several(Math.max(1, Math.round(10 * share)), EDGE_FROM_RIVER),
        standing: plant(usual, random() < 3 * 0.6 * share ? 1 : 0, 4, 2),
      };
    case 'wetland':
      return { ...none, standing: reeds ? plant('reeds', share > 0.15 ? 2 : 1, 5, 0) : [] };
    case 'tundra':
      return { ...none, standing: plant('snowTree', random() < 3 * 0.45 * share ? 1 : 0, 4, 2) };
    case 'desert': {
      const chance = (region.rivers ?? []).length > 0 ? 0.8 : 0.22;
      return { ...none, standing: plant('palm', random() < 3 * chance * share ? 1 : 0, 6, 2) };
    }
    case 'hills':
    case 'mountain': {
      const kind = terrain === 'hills' ? 'hill' : 'mountain';
      const most = terrain === 'hills' ? 0.75 : 0.95;
      const fits = Math.min(most, Math.sqrt((share * HEX_AREA) / Math.PI) / 20);
      const middle = {
        x: xs.reduce((sum, x) => sum + x, 0) / xs.length,
        y: ys.reduce((sum, y) => sum + y, 0) / ys.length,
      };
      // Pulled into the region, or smaller, where a river passes at the border.
      for (const size of [fits, fits * 0.8, fits * 0.6]) {
        for (const part of [0, 0.15, 0.3, 0.45]) {
          const at = between(middle, centre(cell), part);
          const peak: Wild = { kind, x: at.x, y: at.y, size };
          if (free(at, 0) && isDry(peak, toRiver)) return { ...none, standing: [peak] };
        }
      }
      return none;
    }
    case 'water':
      return none;
  }
}

/**
 * Moves a hill or mountain of the main ground as little as it takes to stand on that ground and
 * clear of rivers. Where there is no room at all it is left out.
 */
function settle(peak: Wild, { cell, terrain }: SampleRegion, ground: Ground): Wild[] {
  const { patches, toRiver } = ground;
  const middle = centre(cell);
  const good = (each: Wild): boolean =>
    isDry(each, toRiver) &&
    [-14, 0, 14].every((side) => {
      const foot = { x: each.x + side * each.size, y: each.y + 7 * each.size };
      return groundAt(foot, terrain, patches) === terrain;
    });
  for (const size of [1, 0.85, 0.7]) {
    for (const away of [0, 7, 14, 21, 28]) {
      for (let i = 0; i < (away ? 8 : 1); i++) {
        const angle = (i / 8) * 2 * Math.PI;
        const moved: Wild = {
          ...peak,
          x: peak.x + Math.cos(angle) * away,
          y: peak.y + Math.sin(angle) * away,
          size: peak.size * size,
        };
        // Never farther out than the mockup has them.
        const out = Math.hypot(moved.x - middle.x, moved.y - middle.y);
        if (away && out > 34) continue;
        if (good(moved)) return [moved];
      }
    }
  }
  return [];
}

/** Whether a hill or mountain covers no river, tried at points all over it. */
export function isDry({ kind, x, y, size }: Wild, toRiver: Ground['toRiver']): boolean {
  const [left, right, top] = kind === 'mountain' ? [-23, 27, -31] : [-24, 27, -14];
  for (const up of [0, 0.25, 0.5, 0.75, 1]) {
    for (const side of up === 1 ? [0] : [left, left / 2, 0, right / 2, right]) {
      const at = { x: x + side * (1 - up) * size, y: y + (8 + (top - 8) * up) * size };
      if (toRiver(at) <= EDGE_FROM_RIVER) return false;
    }
  }
  return true;
}

const between = (from: Point, to: Point, part: number): Point => ({
  x: from.x + (to.x - from.x) * part,
  y: from.y + (to.y - from.y) * part,
});

/** The ground at a place in a region. Of patches that overlap, the last one is on top. */
export function groundAt<Main>(
  at: Point,
  main: Main,
  patches: readonly PlacedPatch[],
): Main | Terrain {
  for (let i = patches.length - 1; i >= 0; i--) {
    const patch = patches[i];
    if (patch && isIn(at, patch.shape)) return patch.terrain;
  }
  return main;
}

function isIn({ x, y }: Point, shape: readonly Point[]): boolean {
  let inside = false;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length] as Point;
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
  });
  return inside;
}
