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

/** How homes look and how close together they stand. Towns are drawn smaller, to fit. */
const HOMES: Record<
  SampleSettlement['tier'],
  { names: SpriteName[]; size: number; spread: number }
> = {
  Camp: { names: ['hut', 'tent'], size: 0.62, spread: 20 },
  Village: { names: ['villageHouse', 'villageCottage'], size: 0.55, spread: 14 },
  Town: { names: ['townHouse', 'townRow', 'villageHouse', 'townHouse'], size: 0.5, spread: 10.5 },
};
/** People and carts fit the homes around them. */
export const TOWN_SCALE = 0.62;

export interface Walker {
  from: Point;
  to: Point;
  start: number;
  speed: number;
  look: number;
}

/**
 * Everything that stands on the land, from back to front. For the land itself, the sizes, places and
 * order of random numbers are the mockup's, so a tree stands exactly where the mockup has it.
 */
export function decorate(map: SampleMap): {
  /** With the region that each one stands on. */
  placed: (Placed & { cell: Cell })[];
  houses: Placed[];
  walkers: Walker[];
} {
  const plains = new Set(
    map.regions.filter((r) => r.terrain === 'plains').map((r) => cellKey(r.cell)),
  );
  const towns = map.settlements.map((settlement) => townOf(settlement, plains));
  const houses = towns.flatMap((town) => town.houses);
  // Nothing grows through a home.
  const open = ({ x, y }: Point, room: number): boolean =>
    houses.every((house) => Math.hypot(house.x - x, house.y - y) > room);
  const fields = towns.flatMap((town) => town.fields).filter(({ field }) => open(field, 20));
  // Trees keep away from the camp and its baskets.
  const home = map.camp && centre(map.camp.cell);
  const clear = ({ name, x, y }: Placed): boolean =>
    name !== 'tree' ||
    (open({ x, y }, 13) &&
      (!home ||
        (Math.hypot(x - home.x, y - home.y) > 46 &&
          Math.hypot(x - home.x - 62, y - home.y - 8) > 26)));
  return {
    placed: [
      ...map.regions.flatMap((region) => {
        const nature = natureOf(region);
        const here = fields.filter(({ cell }) => cellKey(cell) === cellKey(region.cell));
        return [
          ...nature.grass,
          ...here.map(({ field }) => field),
          ...nature.standing.filter(clear),
        ].map((each) => ({ ...each, cell: region.cell }));
      }),
    ],
    houses,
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
  const kinds = HOMES[town.tier];
  const build = ({ x, y }: Point, count: number): void => {
    for (let i = 0; i < count; i++) {
      // Turning by the golden angle spreads houses evenly around the middle.
      const angle = i * 2.39996 + random() * 0.4;
      const away = 4 + Math.sqrt(i) * kinds.spread;
      const at = { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away * 0.85 };
      const name = kinds.names[Math.floor(random() * kinds.names.length)] ?? 'hut';
      houses.push({ name, ...at, size: kinds.size });
    }
  };
  build(middle, town.houses);
  if (town.span) {
    const { x, y } = centre(town.span);
    build({ x: x - 8, y }, 8);
  }
  houses.sort((a, b) => a.y - b.y);
  // The hall stands at the back, where it does not hide the homes.
  if (town.capital && houses[0]) houses[0].name = 'townHall';

  const around = neighbours(town.cell);
  const fields: { cell: Cell; field: Placed }[] = [];
  around.forEach((cell, edge) => {
    if (edge % 2 || town.tier === 'Camp' || !plains.has(cellKey(cell))) return;
    const { x, y } = centre(cell);
    for (let i = 0; i < 3; i++) {
      const at = { x: x - 26 + i * 18 + random() * 4, y: y - 10 + (i % 2) * 16 };
      fields.push({
        cell,
        field: { name: 'field', ...at, size: 0.46, turn: random() * 0.4 - 0.2 },
      });
    }
  });

  const near = ({ x, y }: Point, width: number, height: number): Point => ({
    x: x + (random() - 0.5) * width,
    y: y + (random() - 0.5) * height,
  });
  const count = Math.min(14, Math.round(town.people / 12) + 2);
  const walkers = Array.from({ length: count }, (_, i): Walker => ({
    start: random() * 6.28,
    speed: 0.12 + random() * 0.14,
    look: i % 10,
    from: near(middle, 20, 16),
    to: near(centre(around[i % 6] ?? town.cell), 30, 24),
  }));
  return { houses, fields, walkers };
}
