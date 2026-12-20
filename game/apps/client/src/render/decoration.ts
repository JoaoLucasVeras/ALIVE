import type { Cell, Point } from '@alive/hex';
import { neighbours } from '@alive/hex';
import { centre, RADIUS } from './map-units.ts';
import type { SampleMap, SampleRegion, SampleSettlement } from './sample-map.ts';
import { cellKey, cosmeticRandom } from './sample-map.ts';
import type { SpriteName } from './sprites/catalogue.ts';

export interface Placed extends Point {
  name: SpriteName;
  size: number;
  turn?: number;
  /** Seen only from close by. */
  close?: boolean;
}

export interface Walker {
  from: Point;
  to: Point;
  start: number;
  speed: number;
}

/**
 * Everything that stands on the land, from back to front. The sizes, places and order of random
 * numbers are the mockup's, so a tree stands exactly where the mockup has it.
 */
export function decorate(map: SampleMap): { placed: Placed[]; walkers: Walker[] } {
  const plains = new Set(
    map.regions.filter((r) => r.terrain === 'plains').map((r) => cellKey(r.cell)),
  );
  const towns = map.settlements.map((settlement) => townOf(settlement, plains));
  const fields = towns.flatMap((town) => town.fields);
  return {
    placed: [
      ...map.regions.flatMap((region) => {
        const nature = natureOf(region);
        const here = fields.filter(({ cell }) => cellKey(cell) === cellKey(region.cell));
        return [...nature.grass, ...here.map(({ field }) => field), ...nature.standing];
      }),
      ...towns.flatMap((town) => town.houses),
    ],
    walkers: towns.flatMap((town) => town.walkers),
  };
}

function natureOf({ cell, terrain }: SampleRegion): { grass: Placed[]; standing: Placed[] } {
  const random = cosmeticRandom(cell.col * 7919 + cell.row * 104729 + 3);
  const { x, y } = centre(cell);
  const scatter = (reach: number, flat = 1): Point => {
    const angle = random() * 6.283;
    const away = Math.sqrt(random()) * RADIUS * reach;
    return { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away * flat };
  };
  const trees: Placed[] = [];
  const tree = (at: Point, radius: number): void =>
    void trees.push({ name: 'tree', ...at, size: radius / 8 });
  if (terrain === 'forest') for (let i = 0; i < 22; i++) tree(scatter(0.78, 0.9), 5 + random() * 3);
  if (terrain === 'plains' || terrain === 'wetland') {
    for (let i = 0; i < 3; i++) if (random() > 0.4) tree(scatter(0.7), 4 + random() * 2);
  }
  const tufts = Array.from({ length: 10 }, () => scatter(0.8));
  const peaks: Placed[] = [];
  for (let i = 0; i < 3; i++) {
    if (terrain === 'mountain') {
      const at = { x: x - 20 + i * 18 + random() * 6, y: y + 8 - random() * 10 };
      peaks.push({ name: 'mountain', ...at, size: (16 + random() * 8) / 20 });
    }
    if (terrain === 'hills') {
      const at = { x: x - 22 + i * 20 + random() * 6, y: y + 6 + random() * 8 };
      peaks.push({ name: 'hill', ...at, size: (12 + random() * 5) / 20 });
    }
  }
  trees.sort((a, b) => a.y - b.y);
  return {
    grass:
      terrain === 'plains'
        ? tufts.map((at) => ({ name: 'grass', ...at, size: 1, close: true }))
        : [],
    standing: [...peaks, ...trees],
  };
}

function townOf(town: SampleSettlement, plains: ReadonlySet<string>) {
  const random = cosmeticRandom(town.cell.col * 31 + town.cell.row * 17 + 11);
  const middle = centre(town.cell);
  const houses: Placed[] = [];
  const build = ({ x, y }: Point, count: number): void => {
    for (let i = 0; i < count; i++) {
      // Turning by the golden angle spreads houses evenly around the middle.
      const angle = i * 2.39996 + random() * 0.4;
      const away = 8 + Math.sqrt(i) * 9;
      const at = { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away * 0.85 };
      houses.push({ name: 'house', ...at, size: 1 });
    }
  };
  build(middle, town.houses);
  if (town.span) {
    const { x, y } = centre(town.span);
    build({ x: x - 8, y }, 8);
  }
  houses.sort((a, b) => a.y - b.y);
  if (town.capital && houses[0]) houses[0].size = 1.5;

  const around = neighbours(town.cell);
  const fields: { cell: Cell; field: Placed }[] = [];
  around.forEach((cell, edge) => {
    if (edge % 2 || town.tier === 'Camp' || !plains.has(cellKey(cell))) return;
    const { x, y } = centre(cell);
    for (let i = 0; i < 3; i++) {
      const at = { x: x - 26 + i * 18 + random() * 4, y: y - 10 + (i % 2) * 16 };
      fields.push({ cell, field: { name: 'field', ...at, size: 1, turn: random() * 0.4 - 0.2 } });
    }
  });

  const near = ({ x, y }: Point, width: number, height: number): Point => ({
    x: x + (random() - 0.5) * width,
    y: y + (random() - 0.5) * height,
  });
  const count = Math.min(14, Math.round(town.people / 12) + 2);
  const walkers = Array.from({ length: count }, (_, i): Walker => ({
    start: random() * 6.28,
    speed: 0.25 + random() * 0.3,
    from: near(middle, 20, 16),
    to: near(centre(around[i % 6] ?? town.cell), 30, 24),
  }));
  return { houses, fields, walkers };
}
