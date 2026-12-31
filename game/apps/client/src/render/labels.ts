import type { Point } from '@alive/hex';
import type { Texture } from 'pixi.js';
import { Container, Sprite } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import type { Frame } from './map-text.ts';
import { BODY, picture, TITLE, write } from './map-text.ts';
import { centre, HEX_WIDTH, RADIUS } from './map-units.ts';
import { peopleColour } from './peoples.ts';
import type { SampleMap } from './sample-map.ts';
import { cellKey } from './sample-map.ts';

const ORIGIN = { x: 130, y: 20 };
const FRAME: Frame = { width: 260, height: 64, origin: ORIGIN };

interface Label {
  at: Point;
  sprite: Sprite;
  /** Shown only from far away, only from nearer, or always. */
  from: 'far' | 'near' | 'anywhere';
  /** How far below the point it sits: some map units, then some pixels. */
  below: [units: number, pixels: number];
  halfWidth: number;
}

/** Names of places, and the names on the mockup's own maps. They keep their size at every zoom. */
export class MapLabels {
  readonly root = new Container();
  #map: SampleMap;
  #labels: Label[] = [];
  #sharpness = 1;

  constructor(map: SampleMap) {
    this.#map = map;
  }

  paint(theme: Theme, sharpness: number): void {
    for (const { sprite } of this.#labels) sprite.destroy({ texture: true, textureSource: true });
    this.#labels = [];
    this.#sharpness = sharpness;
    const add = (
      at: Point,
      from: Label['from'],
      below: Label['below'],
      draw: (c: CanvasRenderingContext2D) => number | undefined,
    ): void => {
      let halfWidth = 0;
      const sprite = new Sprite(
        picture(FRAME, sharpness, (c) => {
          halfWidth = (draw(c) ?? 0) / 2;
        }),
      );
      this.#labels.push({ at, sprite, from, below, halfWidth });
      this.root.addChild(sprite);
    };
    const fog = new Map(this.#map.regions.map((region) => [cellKey(region.cell), region.fog]));
    for (const { name, people, tier, civ, cell } of this.#map.settlements) {
      if (fog.get(cellKey(cell)) === 'hidden') continue;
      add(centre(cell), 'near', [RADIUS * 0.62, 14], (c) => {
        write(c, theme, name, 0, `600 13px ${TITLE}`, 4);
        write(c, theme, `${tier} · ${people}`, 14, `500 11px ${BODY}`, 3, 0.75);
      });
      add(centre(cell), 'far', [0, 0], (c) => {
        c.beginPath();
        c.arc(0, 0, 9, 0, Math.PI * 2);
        c.fillStyle = peopleColour(theme, civ);
        c.fill();
        c.strokeStyle = theme.labelHalo;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#fff';
        c.font = `600 10px ${TITLE}`;
        c.fillText(tier.charAt(0), 0, 3.5);
        write(c, theme, `${name}  ${people}`, 24, `600 13px ${TITLE}`, 4);
      });
    }
    const { tin, places } = this.#map;
    if (tin) {
      add(centre(tin), 'far', [0, 4], (c) => {
        write(c, { ...theme, label: theme.warn }, 'Tin Hills', 0, `500 11px ${BODY}`, 3);
      });
    }
    for (const { name, col, row } of places) {
      // Every second row is half a hex to the right.
      const start = centre({ col: 0, row: Math.floor(row) % 2 });
      const at = { x: start.x + col * HEX_WIDTH, y: row * RADIUS * 1.5 };
      add(at, 'anywhere', [0, 4], (c) => write(c, theme, name, 0, `600 13px ${TITLE}`, 4));
    }
  }

  follow(camera: Camera): void {
    const far = camera.level === 'Strategic';
    // Whole screen pixels keep the letters sharp.
    const snap = (at: number): number => Math.round(at * this.#sharpness) / this.#sharpness;
    for (const label of this.#labels) {
      const at = camera.toScreen(label.at.x, label.at.y);
      const [units, pixels] = label.below;
      const y = at.y + units * camera.zoom + pixels;
      label.sprite.position.set(snap(at.x - ORIGIN.x), snap(y - ORIGIN.y));
      // A place name cut off by the edge of the screen is left out, as in the mockup.
      const whole = label.halfWidth === 0 || at.x - label.halfWidth >= 10;
      label.sprite.visible = whole && (label.from === 'anywhere' || (label.from === 'far') === far);
    }
  }
}

/** The deposit mark on the tin hills. It grows with the map, so it is drawn larger than life. */
export function tinMark(theme: Theme): Texture {
  return picture(FRAME, 4, (c) => {
    c.beginPath();
    c.arc(0, 0, 5, 0, Math.PI * 2);
    c.fillStyle = theme.warn;
    c.fill();
    c.fillStyle = '#fff';
    c.font = `600 7px ${BODY}`;
    c.fillText('Sn', 0, 2.5);
  });
}
export const TIN_ORIGIN = { x: ORIGIN.x / FRAME.width, y: ORIGIN.y / FRAME.height };
