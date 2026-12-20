import type { Cell } from '@alive/hex';
import { Container, Sprite, Texture } from 'pixi.js';
import type { Theme } from '../theme.ts';
import type { Camera } from './camera.ts';
import { centre, RADIUS } from './map-units.ts';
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
  cell: Cell;
  sprite: Sprite;
  far: boolean;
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
    const add = (cell: Cell, far: boolean, draw: (c: CanvasRenderingContext2D) => void): void => {
      const sprite = new Sprite(picture(sharpness, draw));
      this.#labels.push({ cell, sprite, far });
      this.root.addChild(sprite);
    };
    const fog = new Map(this.#map.regions.map((region) => [cellKey(region.cell), region.fog]));
    for (const { name, people, tier, civ, cell } of this.#map.settlements) {
      if (fog.get(cellKey(cell)) === 'hidden') continue;
      add(cell, false, (c) => {
        write(c, theme, name, 0, `600 13px ${TITLE}`, 4);
        write(c, theme, `${tier} · ${people}`, 14, `500 11px ${BODY}`, 3, 0.75);
      });
      add(cell, true, (c) => {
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
    add(this.#map.tin, true, (c) => {
      write(c, { ...theme, label: theme.warn }, 'Tin Hills', 4, `500 11px ${BODY}`, 3);
    });
  }

  follow(camera: Camera): void {
    const far = camera.level === 'Strategic';
    // Whole screen pixels keep the letters sharp.
    const snap = (at: number): number => Math.round(at * this.#sharpness) / this.#sharpness;
    for (const label of this.#labels) {
      label.sprite.visible = label.far === far;
      const { x, y } = centre(label.cell);
      const at = camera.toScreen(x, y);
      const below = far ? 0 : RADIUS * camera.zoom * 0.62 + 14;
      label.sprite.position.set(snap(at.x - ORIGIN.x), snap(at.y + below - ORIGIN.y));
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
): void {
  c.font = font;
  c.lineWidth = halo;
  c.strokeStyle = theme.labelHalo;
  c.strokeText(text, 0, y);
  c.globalAlpha = strength;
  c.fillStyle = theme.label;
  c.fillText(text, 0, y);
  c.globalAlpha = 1;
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
