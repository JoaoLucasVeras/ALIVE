import type { Cell, Point } from '@alive/hex';
import { neighbours } from '@alive/hex';
import { regionsAround } from './changes.ts';
import { centre } from './map-units.ts';
import type { Placed } from './dress.ts';
import { dress } from './dress.ts';
import { farNatureOf } from './far-nature.ts';
import type { Ground, Wild } from './nature.ts';
import { natureOf } from './nature.ts';
import { measureLines, measureRivers } from './near-rivers.ts';
import { placePatches } from './patches.ts';
import { coursesOf } from './road-course.ts';
import { riverLines } from './rivers.ts';
import { layoutOf } from './settlement-layout.ts';
import type { SampleMap, SampleRegion, SampleSettlement } from './sample-map.ts';
import { cellKey, cosmeticRandom } from './sample-map.ts';
import type { SpriteName } from './sprites/catalogue.ts';

/** How homes look and how close together they stand. Towns are drawn smaller, to fit. */
const HOMES: Record<
  SampleSettlement['tier'],
  { names: SpriteName[]; size: number; spread: number }
> = {
  Camp: { names: ['hut', 'tent'], size: 0.62, spread: 20 },
  Village: { names: ['villageHouse', 'villageCottage'], size: 0.55, spread: 14 },
  Town: { names: ['townHouse', 'townRow', 'villageHouse', 'townHouse'], size: 0.5, spread: 10.5 },
};
/** Circles around the fire where nothing else stands: from the fire to the middle, and how large. */
const CAMP_ROOM = [
  [0, 0, 46],
  [62, 8, 26],
] as const;
/** The same around the fire of a camp that is not the first. */
const SMALL_CAMP_ROOM = [[0, 0, 46]] as const;
/** The camp's trees, bushes, and huts. */
const AROUND_CAMP = [
  [-82, -47, 32],
  [-73, 31, 26],
  [-14, 62, 26],
  [-34, -50, 24],
  [26, -56, 24],
] as const;
/** How far trees stand from the middle of a road. */
const TREE_FROM_ROAD = 12;
/** People and carts fit the homes around them. */
export const TOWN_SCALE = 0.62;

export interface Walker {
  from: Point;
  to: Point;
  start: number;
  speed: number;
  look: number;
}

export interface Decoration {
  houses: Placed[];
  walkers: Walker[];
  /** What stands on a region. */
  near(region: SampleRegion): Placed[];
  /** The same seen from far away: fewer and larger drawings. */
  far(region: SampleRegion): Placed[];
}

/** Decides what stands where on a map. A region is worked out only when it is asked for. */
export function decorate(map: SampleMap): Decoration {
  const plains = new Set(
    map.settlements.length === 0
      ? []
      : map.regions.filter((r) => r.terrain === 'plains').map((r) => cellKey(r.cell)),
  );
  const towns = map.settlements.map((settlement) => townOf(settlement, plains));
  const houses = towns.flatMap((town) => town.houses);
  // Nothing grows through a home.
  const open = ({ x, y }: Point, room: number): boolean =>
    houses.every((house) => Math.hypot(house.x - x, house.y - y) > room);
  const fields = towns.flatMap((town) => town.fields).filter(({ field }) => open(field, 20));
  // Trees keep away from homes, and everything but grass from the camp and its baskets. Around a camp
  // on real land there is also room for its own trees, bushes and huts.
  const firstRoom = [...CAMP_ROOM, ...(map.coastlines ? AROUND_CAMP : [])];
  const kept = [
    ...(map.campToCome ? [{ cell: map.campToCome, room: firstRoom }] : []),
    ...map.homes.map((home) => ({
      cell: home.cell,
      room: [...(home.first ? firstRoom : SMALL_CAMP_ROOM), ...layoutOf(home, map).kept],
    })),
  ].flatMap(({ cell, room }) => {
    const { x, y } = centre(cell);
    return room.map(([dx, dy, wide]) => ({ x: x + dx, y: y + dy, wide }));
  });
  const clear = ({ kind, x, y, size }: Wild): boolean => {
    const peak = kind === 'hill' || kind === 'mountain';
    const more = peak ? 14 * size : 0;
    return (
      (peak || open({ x, y }, 13)) &&
      kept.every((spot) => Math.hypot(x - spot.x, y - spot.y) > spot.wide + more)
    );
  };
  const built = map.homes.flatMap((home) => {
    const { x, y } = centre(home.cell);
    return layoutOf(home, map).kept.map(([dx, dy, wide]) => ({ x: x + dx, y: y + dy, wide }));
  });
  const clearOfBuildings = ({ x, y, size }: Wild): boolean =>
    built.every((spot) => Math.hypot(x - spot.x, y - spot.y) > spot.wide + 4 * size);
  // Trees make room for roads. Hills and mountains do not: roads go around them.
  const roads = measureLines(coursesOf(map).map(({ points }) => points));
  const offRoads = (wild: Wild, room: number): boolean =>
    wild.kind === 'hill' || wild.kind === 'mountain' || roads(wild) > room;
  // In mockup 0.1 trees may stand in the river, and its maps have to stay as they are.
  const toRiver = map.coastlines ? measureRivers(riverLines(map)) : () => Infinity;
  const groundOf = (region: SampleRegion): Ground => ({
    patches: placePatches(
      region,
      regionsAround(map, region.cell).map((other) => other?.terrain),
    ),
    toRiver,
    reeds: map.coastlines ?? false,
  });
  return {
    houses,
    walkers: towns.flatMap((town) => town.walkers),
    near(region) {
      const { grass, standing } = natureOf(region, groundOf(region));
      const here = fields.filter(({ cell }) => cellKey(cell) === cellKey(region.cell));
      return [
        ...grass.map((wild) => dress(wild, region.climate)),
        ...here.map(({ field }) => field),
        ...standing
          .filter((wild) => clear(wild) && offRoads(wild, TREE_FROM_ROAD))
          .map((wild) => dress(wild, region.climate)),
      ];
    },
    // Mockup 0.1 shows nothing from far away, mockup 0.2 does.
    far: (region) =>
      map.coastlines
        ? farNatureOf(region, map, toRiver)
            .filter((wild) => clearOfBuildings(wild) && offRoads(wild, 8 + 6 * wild.size))
            .map((wild) => dress(wild, region.climate))
        : [],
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
        field: { name: 'field', ...at, size: 0.46, flat: true, turn: random() * 0.4 - 0.2 },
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
