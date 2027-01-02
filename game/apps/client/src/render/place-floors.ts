import type { Cell, Point } from '@alive/hex';
import { cellToId, neighbours } from '@alive/hex';
import { Container, Graphics } from 'pixi.js';
import { sameData } from '../session/same-data.ts';
import { borderLines } from './borders.ts';
import type { GroundPalette } from './ground-palette.ts';
import type { MapHome, SampleMap } from './sample-map.ts';

/** From mockup 0.2: how far inside its land the floor of a village ends, and how strong it is. */
const INSET = 14;
const STRENGTH = 0.32;
/** How often its corners are cut, which makes them round. */
const CUTS = 2;
/** Seconds until a floor is trodden or grown over. */
const FADE = 6;

interface Floor {
  land: readonly Cell[];
  draw: Graphics;
}

/**
 * The ground that people have trodden in villages. It shows how far a place reaches. In a region where
 * nobody lives it is grown over.
 */
export class PlaceFloors {
  readonly root = new Container();
  #palette: GroundPalette;
  #floors = new Map<number, Floor>();
  /** Those that another one takes the place of. */
  #old: Graphics[] = [];

  constructor(map: SampleMap, palette: GroundPalette) {
    this.#palette = palette;
    this.update(map);
    this.keepUp();
  }

  update(map: SampleMap): void {
    const gone = new Set(this.#floors.keys());
    for (const home of map.homes) {
      if (home.tier === 'camp') continue;
      gone.delete(home.id);
      const land = livedIn(home);
      const old = this.#floors.get(home.id);
      if (old && sameData(old.land, land)) continue;
      const draw = this.root.addChild(new Graphics({ alpha: 0 }));
      for (const loop of floorOf(land)) draw.poly(loop);
      const { climate } = map.regions[cellToId(map.size, home.cell)] ?? {};
      draw.fill(this.#palette.ink('road', climate));
      if (old) this.#old.push(old.draw);
      this.#floors.set(home.id, { land, draw });
    }
    for (const id of gone) {
      const floor = this.#floors.get(id);
      if (floor) this.#old.push(floor.draw);
      this.#floors.delete(id);
    }
  }

  /** People tread the ground slowly, and grass grows over it slowly. */
  animate(seconds: number): void {
    const step = (STRENGTH * seconds) / FADE;
    for (const { draw } of this.#floors.values())
      draw.alpha = Math.min(STRENGTH, draw.alpha + step);
    this.#old = this.#old.filter((draw) => {
      draw.alpha = Math.max(0, draw.alpha - step);
      if (draw.alpha === 0) draw.destroy();
      return !draw.destroyed;
    });
  }

  keepUp(): void {
    this.animate(FADE);
  }
}

/** The regions of a place where somebody lives. */
const livedIn = (home: MapHome): Cell[] => {
  const land = landOf(home);
  return land.slice(0, land.length - (home.empty ?? 0));
};

/** Every region a place covers, its first one first. */
export const landOf = ({ cell, more = [] }: Pick<MapHome, 'cell' | 'more'>): Cell[] => [
  cell,
  ...more.map((region) => region.cell),
];

/** The outline of these regions, a little inside them and with round corners. */
export function floorOf(land: readonly Cell[]): Point[][] {
  const isOwn = ({ col, row }: Cell): boolean =>
    land.some((each) => each.col === col && each.row === row);
  const edges = land.flatMap((cell) =>
    neighbours(cell).flatMap((next, edge) => (isOwn(next) ? [] : [{ cell, edge }])),
  );
  return borderLines(edges, INSET).map(({ points }) => {
    let line = points;
    for (let i = 0; i < CUTS; i++) line = cutCorners(line);
    return line;
  });
}

const cutCorners = (line: readonly Point[]): Point[] =>
  line.flatMap((a, i) => {
    const b = line[(i + 1) % line.length] ?? a;
    const between = (part: number): Point => ({
      x: a.x + (b.x - a.x) * part,
      y: a.y + (b.y - a.y) * part,
    });
    return [between(0.25), between(0.75)];
  });
