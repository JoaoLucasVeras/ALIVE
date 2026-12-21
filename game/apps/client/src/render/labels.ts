import type { Point } from '@alive/hex';
import { Container, Sprite, Texture } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { centre, HEX_WIDTH, RADIUS } from './map-units.ts';
import { civColours } from './overlay.ts';
import type { SampleMap } from './sample-map.ts';
import { cellKey } from './sample-map.ts';

const WIDTH = 260;
const HEIGHT = 64;
/** The label's own zero point, inside its picture. */
const ORIGIN = { x: 130, y: 20 };
const TITLE = '"Space Grotesk", "Segoe UI", sans-serif';
const BODY = 'Inter, "Segoe UI", sans-serif';

interface Label {
  at: Point;
  sprite: Sprite;
  /** Shown only from far away, only from nearer, or always. */
  from: 'far' | 'near' | 'anywhere';
  /** How far below the point it sits: some map units, then some pixels. */
  below: [units: number, pixels: number];
  halfWidth: number;
}

/** Names on the map. They keep their size on screen at every zoom. */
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
        picture(sharpness, (c) => {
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
        c.fillStyle = civColours(theme)[civ] ?? theme.accent;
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
    const { tin, camp, places } = this.#map;
    if (tin) {
      add(centre(tin), 'far', [0, 4], (c) => {
        write(c, { ...theme, label: theme.warn }, 'Tin Hills', 0, `500 11px ${BODY}`, 3);
      });
    }
    if (camp) {
      add(centre(camp.cell), 'anywhere', [84, 8], (c) => {
        const width = write(c, theme, camp.name, 0, `600 15px ${TITLE}`, 4);
        write(c, theme, 'Camp · 10 people', 16, `500 12px ${BODY}`, 3);
        return width;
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

function write(
  c: CanvasRenderingContext2D,
  theme: Theme,
  text: string,
  y: number,
  font: string,
  halo: number,
  strength = 1,
): number {
  c.font = font;
  c.lineWidth = halo;
  c.strokeStyle = theme.labelHalo;
  c.strokeText(text, 0, y);
  c.globalAlpha = strength;
  c.fillStyle = theme.label;
  c.fillText(text, 0, y);
  c.globalAlpha = 1;
  return c.measureText(text).width;
}

function picture(sharpness: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * sharpness;
  canvas.height = HEIGHT * sharpness;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser cannot draw the labels');
  c.setTransform(sharpness, 0, 0, sharpness, ORIGIN.x * sharpness, ORIGIN.y * sharpness);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  draw(c);
  return Texture.from({ resource: canvas, resolution: sharpness }, true);
}

/** The deposit mark on the tin hills. It grows with the map, so it is drawn larger than life. */
export function tinMark(theme: Theme): Texture {
  return picture(4, (c) => {
    c.beginPath();
    c.arc(0, 0, 5, 0, Math.PI * 2);
    c.fillStyle = theme.warn;
    c.fill();
    c.fillStyle = '#fff';
    c.font = `600 7px ${BODY}`;
    c.fillText('Sn', 0, 2.5);
  });
}
export const TIN_ORIGIN = { x: ORIGIN.x / WIDTH, y: ORIGIN.y / HEIGHT };
