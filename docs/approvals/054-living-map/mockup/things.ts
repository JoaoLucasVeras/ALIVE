// What people hold and carry. New drawings, in the style of the Stone era camp. Tools have 0,0 in the hand, and loads in the middle of what is carried.
import { Rectangle, Texture, TextureSource } from 'pixi.js';
import { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import type { Theme } from '../../../../game/apps/client/src/theme.ts';

const WOOD = '#6b4a30', FLINT = '#566068', FLAKE = '#cfd6d6', STONE = '#a9a49a', STONE2 = '#cbc6bb', CLAY = '#a9603f', CLAY2 = '#c27a55', FISH = '#7f9bab', FISH2 = '#c5d5dc', HIDE = '#a06a45', BERRY = '#b8433a', REED = '#7f9a4c';
const sheaf = (pen: Pen, a: string, b: string): void => { pen.shape(a, -2, 5, -0.9, 0.6, -3.4, -5.4, 3.4, -5.4, 0.9, 0.6, 2, 5); for (const x of [-2.2, 0, 2.2]) pen.line(b, 0.7, x * 0.3, 0.4, x, -5.2); pen.line(WOOD, 1, -1, 0.8, 1, 0.8); };
const DRAW = {
  axe: (p) => { p.line(WOOD, 1.3, 0, 2, 0, -7); p.shape(FLINT, -0.6, -8, 4, -8.6, 4.6, -5, -0.6, -5.4); p.shape(FLAKE, 3, -8.5, 4, -8.6, 4.6, -5, 3.4, -5.1); },
  spear: (p) => { p.line(WOOD, 1.1, 0, 6, 0, -11); p.shape(FLINT, -1.5, -11, 0, -15, 1.5, -11); },
  hammer: (p) => { p.line(WOOD, 1.3, 0, 2, 0, -5.4); p.ellipse(STONE, 0, -6.4, 3.2, 2); p.ellipse(STONE2, -0.5, -6.9, 1.9, 0.9); },
  stick: (p) => { p.line(WOOD, 1.3, 0, -6, 0, 6); p.shape(FLINT, -1.2, 5, 0, 8.4, 1.2, 5); },
  sickle: (p) => { p.line(WOOD, 1.3, 0, 2, 0, -2); p.curve(FLINT, 1.5, 0, -2, 1, -7, 5.4, -6.4); },
  net: (p) => { p.line(WOOD, 1.1, 0, 3, 0, -6); p.ring(WOOD, 1, 0, -9, 3.4); p.line(FLAKE, 0.5, -3, -10, 3, -8); p.line(FLAKE, 0.5, -3, -8, 3, -10); p.line(FLAKE, 0.5, 0, -12, 0, -6); },
  berries: (p) => { p.shape(p.t.field2, -4.2, -1.6, 4.2, -1.6, 3, 3, -3, 3); p.line('rgba(18,34,30,0.25)', 0.7, -3.6, 0.6, 3.6, 0.6); p.ellipse(BERRY, 0, -1.8, 3.8, 1.7); },
  grain: (p) => sheaf(p, p.t.field, p.t.field2),
  reeds: (p) => sheaf(p, REED, p.t.tree),
  logs: (p) => { for (const [x, y] of [[0, 1.6], [0.6, -1.4]] as const) { p.line(WOOD, 2.6, x - 7, y, x + 6, y); p.circle(p.t.wall, x + 6.4, y, 1.1); } },
  game: (p) => { p.path(HIDE, 'M-6.4 1Q-5.4 -3.4 0 -3Q5 -3.4 6 0Q3 3.2 -2 2.8Q-5 3.2 -6.4 1Z'); p.circle(HIDE, 6.6, 1.4, 1.9); p.line(HIDE, 1.2, -4.6, 2, -5.4, 6); p.line(HIDE, 1.2, 3, 2, 2.6, 6); p.path(p.t.wall, 'M-4 2.6Q0 1 4 2.4Q0 3.6 -4 2.6Z'); p.line(p.t.wall, 0.8, 7.4, 0, 9, -2.6); },
  fish: (p) => { p.line(WOOD, 1, -7, -3, 7, -3); for (const x of [-4.4, 0, 4.4]) { p.ellipse(FISH, x, 0.8, 1.6, 3.3); p.ellipse(FISH2, x - 0.4, 0.6, 0.7, 2.3); p.shape(FISH, x - 1.7, 5.4, x, 3, x + 1.7, 5.4); } },
  stone: (p) => { p.shape(STONE, -4, 2.4, -3.6, -1.6, -0.6, -3.4, 3, -2.4, 4, 1.4, 2, 3); p.shape(STONE2, -3.6, -1.6, -0.6, -3.4, 3, -2.4, 0, -0.6); },
  clay: (p) => { p.shape(p.t.field2, -4, -0.6, 4, -0.6, 2.8, 3.2, -2.8, 3.2); p.ellipse(CLAY, 0, -1.2, 3.8, 2.2); p.ellipse(CLAY2, -0.8, -1.8, 2, 1); },
  bundle: (p) => { p.rect(p.t.wall, -3.6, -4.6, 7.2, 9.2, 2.6); p.rect('rgba(18,34,30,0.14)', 0.8, -4.6, 2.8, 9.2, 2.2); p.line(WOOD, 0.9, -3.6, -1.4, 3.6, -1.4); p.line(WOOD, 0.9, -3.6, 1.8, 3.6, 1.8); },
  basket: (p) => { p.shape(p.t.field2, -4.4, -4, 4.4, -4, 3.2, 4.6, -3.2, 4.6); for (const y of [-1.4, 1.4]) p.line('rgba(18,34,30,0.25)', 0.7, -3.8, y, 3.8, y); p.ellipse(p.t.field, 0, -4.2, 4.4, 1.9); },
  hide: (p) => { p.shape(HIDE, -4, -3, 0, -4, 4, -3, 3, 3.4, 0, 2.4, -3, 3.4); p.line('rgba(18,34,30,0.25)', 0.8, 0, -3, 0, 2); },
} satisfies Record<string, (pen: Pen) => void>;
export type Thing = keyof typeof DRAW;
export const THINGS = Object.keys(DRAW) as Thing[];
const HALF = 17, SCALE = 8;
export const THING_SCALE = SCALE;

export function drawThing(c: CanvasRenderingContext2D, name: Thing, theme: Theme): void { DRAW[name](new Pen(c, theme)); }
/** One texture with all of them. */
export function makeThings(theme: Theme): { textures: Record<Thing, Texture>; paint(theme: Theme): void } {
  const size = HALF * 2 * SCALE, canvas = document.createElement('canvas'), across = 5; canvas.width = size * across; canvas.height = size * Math.ceil(THINGS.length / across);
  const c = canvas.getContext('2d')!, paint = (next: Theme): void => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); THINGS.forEach((name, i) => { c.setTransform(SCALE, 0, 0, SCALE, ((i % across) + 0.5) * size, (Math.floor(i / across) + 0.5) * size); drawThing(c, name, next); }); };
  paint(theme); const source = TextureSource.from({ resource: canvas, autoGenerateMipmaps: true, scaleMode: 'linear' });
  const textures = Object.fromEntries(THINGS.map((name, i) => [name, new Texture({ source, frame: new Rectangle((i % across) * size, Math.floor(i / across) * size, size, size), defaultAnchor: { x: 0.5, y: 0.5 } })])) as Record<Thing, Texture>;
  return { textures, paint(next) { paint(next); source.update(); } };
}
