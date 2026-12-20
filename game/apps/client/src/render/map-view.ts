import type { Cell, Point } from '@alive/hex';
import { cellCentre, cellCorners, HEX_HALF_WIDTH, HEX_RADIUS } from '@alive/hex';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Bounds, Camera, ZoomLevel } from './camera.ts';
import type { SampleMap, SampleRegion } from './sample-map.ts';
import { cosmeticRandom } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { SpriteName } from './sprites/catalogue.ts';

/** The hex package counts in half units, so that corners are whole numbers. */
const HEX_UNITS = 2;
const RADIUS = HEX_RADIUS / HEX_UNITS;

interface Placed {
  name: SpriteName;
  x: number;
  y: number;
  size: number;
}

function centre(cell: Cell): Point {
  const { x, y } = cellCentre(cell);
  return { x: x / HEX_UNITS, y: y / HEX_UNITS };
}

/** The sample map on screen: flat land, rivers and roads, then sprites sorted from back to front. */
export class MapView {
  readonly root = new Container({ isRenderGroup: true });
  #map: SampleMap;
  #land = new Graphics();
  #detail = new Container();
  /** Grass and waves, under everything else that stands on the land. */
  #closeGround = new Container();
  #closeLife = new Container();
  #icons = new Container();

  constructor(map: SampleMap, atlas: Atlas, theme: Theme) {
    this.#map = map;
    this.root.addChild(this.#land, this.#closeGround, this.#detail, this.#closeLife, this.#icons);
    const isClear = clearOf(map);
    const add = (parent: Container, placed: Placed[]): void => {
      placed.sort((a, b) => a.y - b.y);
      for (const { name, x, y, size } of placed) {
        // The atlas is drawn larger than life, so sprites stay sharp up close.
        const sprite = new Sprite({ texture: atlas.textures[name], x, y });
        sprite.scale.set(size / ATLAS_SCALE);
        parent.addChild(sprite);
      }
    };
    add(this.#detail, [
      ...fieldsOn(map),
      ...map.regions.flatMap(natureIn).filter(isClear),
      ...map.settlements.flatMap((s) => housesIn(s.cell, s.house, s.houses)),
    ]);
    add(this.#closeGround, map.regions.flatMap(closeDetailIn).filter(isClear));
    add(
      this.#closeLife,
      map.settlements.flatMap((s) => lifeIn(s.cell, s.houses)),
    );
    add(
      this.#icons,
      map.settlements.map((s) => ({ name: TIER_ICON[s.house], ...centre(s.cell), size: 1 })),
    );
    this.paint(theme);
  }

  /** The middle of the screen can reach the centre of the outermost regions, and no further. */
  get bounds(): Bounds {
    const last = centre({ col: this.#map.size.cols - 1, row: this.#map.size.rows - 1 });
    return { left: 0, top: 0, right: last.x + HEX_HALF_WIDTH / HEX_UNITS, bottom: last.y };
  }

  /** Draws the land in a theme's colours. Sprites follow the atlas. */
  paint(theme: Theme): void {
    const land = this.#land.clear();
    for (const region of this.#map.regions) {
      const points = cellCorners(region.cell).map(({ x, y }) => ({
        x: x / HEX_UNITS,
        y: y / HEX_UNITS,
      }));
      const colour = groundColour(region, theme);
      // The thin edge in the same colour hides the seams between hexes.
      land.poly(points).fill(colour).stroke({ color: colour, width: 1 });
    }
    const trace = (points: Point[]): void =>
      points.forEach(({ x, y }, i) => (i ? land.lineTo(x, y) : land.moveTo(x, y)));
    const river = riverLine(this.#map.river);
    trace(river);
    land.stroke({ color: theme.water, width: 12, cap: 'round', join: 'round' });
    trace(river.slice(0, -RIVER_MOUTH)); // the lighter middle stops before the sea
    land.stroke({ color: theme.water2, width: 3, cap: 'round', join: 'round' });
    for (const road of this.#map.roads) {
      trace(road.map(centre));
      land.stroke({ color: theme.road, width: 5, cap: 'round', join: 'round' });
    }
  }

  showLevel(level: ZoomLevel): void {
    this.#detail.visible = level !== 'Strategic';
    this.#closeGround.visible = level === 'Close';
    this.#closeLife.visible = level === 'Close';
    this.#icons.visible = level === 'Strategic';
  }

  follow(camera: Camera): void {
    this.root.scale.set(camera.zoom);
    const { x, y } = camera.toScreen(0, 0);
    this.root.position.set(x, y);
    // Icons stay the same size on screen.
    for (const icon of this.#icons.children) icon.scale.set(1 / ATLAS_SCALE / camera.zoom);
  }
}

const RIVER_STEPS = 8;
/** Points at the end of the river that are already in the sea. */
const RIVER_MOUTH = 2;

/** A smooth line through the middle of each step between cells, as in the mockup. */
function riverLine(cells: Cell[]): Point[] {
  const points = cells.map(centre);
  const halfway = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const line = points.slice(0, 1);
  points.forEach((bend, i) => {
    const before = points[i - 1];
    const after = points[i + 1];
    if (!after) return void line.push(bend);
    const from = before ? halfway(before, bend) : bend;
    const to = halfway(bend, after);
    for (let step = 1; step <= RIVER_STEPS; step++) {
      const t = step / RIVER_STEPS;
      const mix = (a: number, b: number, c: number): number =>
        (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c;
      line.push({ x: mix(from.x, bend.x, to.x), y: mix(from.y, bend.y, to.y) });
    }
  });
  return line;
}

/** How far a point is from the nearest part of a line. */
function distanceToLine({ x, y }: Point, line: Point[]): number {
  let nearest = Infinity;
  line.forEach((end, i) => {
    const start = line[i - 1];
    if (!start) return;
    const along = { x: end.x - start.x, y: end.y - start.y };
    const t = ((x - start.x) * along.x + (y - start.y) * along.y) / (along.x ** 2 + along.y ** 2);
    const on = Math.min(1, Math.max(0, t));
    nearest = Math.min(nearest, Math.hypot(start.x + along.x * on - x, start.y + along.y * on - y));
  });
  return nearest;
}

/** Keeps trees, reeds and grass out of rivers, roads, fields and towns. */
function clearOf(map: SampleMap): (place: Point) => boolean {
  const river = riverLine(map.river);
  const roads = map.roads.map((road) => road.map(centre));
  const towns = map.settlements.map(({ cell }) => centre(cell));
  const fields = fieldsOn(map);
  return (place) => {
    const near = (points: Point[], reach: number): boolean =>
      points.some(({ x, y }) => Math.hypot(x - place.x, y - place.y) < reach);
    return (
      distanceToLine(place, river) > 14 &&
      roads.every((road) => distanceToLine(place, road) > 8) &&
      !near(towns, 46) &&
      !near(fields, 17)
    );
  };
}

const TIER_ICON = {
  hut: 'tier:camp',
  villageHouse: 'tier:village',
  townHouse: 'tier:town',
} as const;

function groundColour({ cell, terrain }: SampleRegion, theme: Theme): string {
  if (terrain === 'plains') return (cell.col + cell.row) % 3 ? theme.plains : theme.plains2;
  return theme[terrain];
}

/** Trees, hills and reeds, spread as in the mockup. */
function natureIn({ cell, terrain }: SampleRegion): Placed[] {
  const random = cosmeticRandom(cell.col * 7919 + cell.row * 104729 + 3);
  const { x, y } = centre(cell);
  const placed: Placed[] = [];
  const scatter = (reach: number): { x: number; y: number } => {
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * RADIUS * reach;
    return { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away * 0.9 };
  };
  const tree = (reach: number, radius: number, kinds: SpriteName[]): void => {
    const name = kinds[Math.floor(random() * kinds.length)] ?? 'tree1';
    placed.push({ name, ...scatter(reach), size: radius / 8 });
  };
  if (terrain === 'forest') {
    const kinds: SpriteName[] = ['tree1', 'tree2', 'tree3', 'tree1', 'tree4'];
    for (let i = 0; i < 22; i++) tree(0.78, 5 + random() * 3, kinds);
  }
  if (terrain === 'plains' || terrain === 'wetland') {
    for (let i = 0; i < 3; i++) if (random() > 0.4) tree(0.7, 4 + random() * 2, ['tree1', 'tree2']);
  }
  if (terrain === 'wetland') {
    for (let i = 0; i < 7; i++) placed.push({ name: 'reeds', ...scatter(0.7), size: 0.9 });
  }
  if (terrain === 'hills') placed.push({ name: 'hills', x, y, size: 0.95 });
  if (terrain === 'mountain') placed.push({ name: 'mountains', x, y: y + 6, size: 0.95 });
  return placed;
}

/** Seen only from close by. */
function closeDetailIn({ cell, terrain }: SampleRegion): Placed[] {
  const { x, y } = centre(cell);
  if (terrain === 'water') return [{ name: 'waves', x, y, size: 1 }];
  if (terrain !== 'plains') return [];
  const random = cosmeticRandom(cell.col * 271 + cell.row * 8191 + 5);
  return Array.from({ length: 10 }, () => {
    const angle = random() * Math.PI * 2;
    const away = Math.sqrt(random()) * RADIUS * 0.8;
    const place = { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away };
    return { name: 'grass' as const, ...place, size: 1 };
  });
}

function housesIn(cell: Cell, name: SpriteName, count: number): Placed[] {
  const random = cosmeticRandom(cell.col * 31 + cell.row * 17 + 11);
  const { x, y } = centre(cell);
  return Array.from({ length: count }, (_, i) => {
    // Turning by the golden angle spreads houses evenly around the middle.
    const angle = i * 2.39996 + random() * 0.4;
    const away = 8 + Math.sqrt(i) * 9;
    return { name, x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away * 0.85, size: 0.9 };
  });
}

/** Fields that would sit on a road are left out. */
function fieldsOn(map: SampleMap): Placed[] {
  const roads = map.roads.map((road) => road.map(centre));
  return map.fields
    .flatMap(fieldsIn)
    .filter((field) => roads.every((road) => distanceToLine(field, road) > 13));
}

function fieldsIn(cell: Cell): Placed[] {
  const { x, y } = centre(cell);
  return [0, 1, 2].map((i) => ({
    name: 'field' as const,
    x: x - 20 + i * 19,
    y: y - 8 + (i % 2) * 16,
    size: 1,
  }));
}

function lifeIn(cell: Cell, houses: number): Placed[] {
  const random = cosmeticRandom(cell.col * 97 + cell.row * 53 + 2);
  const { x, y } = centre(cell);
  // People stand around the edge of town, where no roof hides them.
  const edge = 14 + Math.sqrt(houses) * 9;
  const count = Math.ceil(houses / 2);
  const people = Array.from({ length: count }, (_, i) => {
    const angle = ((i + random() * 0.6) / count) * Math.PI * 2;
    const away = edge + random() * 5;
    return {
      name: 'villager' as const,
      x: x + Math.cos(angle) * away,
      y: y + Math.sin(angle) * away * 0.85,
      size: 0.8,
    };
  });
  return [...people, { name: 'smoke', x: x + 6, y: y - 18, size: 1 }];
}
