// The four seasons. Summer is the look that is approved already. The others change the colours of the ground and redraw trees, bushes, fields and grass. Snow lies on whatever faces up.
import type { Atlas } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import { ATLAS_SCALE } from '../../../../game/apps/client/src/render/sprites/atlas.ts';
import type { SpriteName } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';
import { SPRITES } from '../../../../game/apps/client/src/render/sprites/catalogue.ts';
import { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import type { Theme, ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
/** Lands by temperature, as the map generator makes them. */
export const CLIMATES = ['cold', 'mild', 'warm', 'tropical'] as const;
export type Climate = (typeof CLIMATES)[number];
type Ground = Partial<Theme>;
const ground = (plains: string, plains2: string, forest: string, hills: string, hills2: string, wetland: string, more: Ground = {}): Ground => ({ plains, plains2, forest, hills, hills2, wetland, ...more });
const GROUND: Record<ThemeName, readonly [Ground, Ground, Ground, Ground]> = {
  light: [
    ground('#c8e197', '#bad784', '#92c36f', '#d8d195', '#c3ba78', '#b0d79f'), {},
    ground('#e0d197', '#d5c384', '#c4a968', '#dabb82', '#c4a268', '#c8c591'),
    ground('#d3dde0', '#c7d3d8', '#b4c4c6', '#d5dadb', '#b9c2c4', '#bccdd0', { road: '#c6bda9', mountain: '#b3b9be', tundra: '#d9e1e4', tundra2: '#cdd7db' }),
  ],
  dark: [
    ground('#5d7b40', '#537137', '#497036', '#766d49', '#655d3b', '#4b6b44'), {},
    ground('#786941', '#6c5d38', '#6a5631', '#785f3e', '#684f32', '#605f40'),
    ground('#78868d', '#6c7b83', '#596a70', '#7c8589', '#687176', '#62747a', { road: '#8c8370', mountain: '#6d737a', tundra: '#829097', tundra2: '#76858c' }),
  ],
};
/** Cold land has long winters. Warm land has no snow, and dries in summer. Tropical land stays green. */
const OTHER: Record<Exclude<Climate, 'mild'>, Record<ThemeName, readonly [string, string, string, string]>> = {
  cold: { light: ['#c6d8b6', '#c9dba5', '#ccd1b4', '#dbe3e7'], dark: ['#64755d', '#5f7246', '#706f58', '#829097'] },
  warm: { light: ['#cbdd98', '#dfd89a', '#d8d596', '#c6dc9b'], dark: ['#5f743f', '#7a7042', '#70693f', '#5a7141'] },
  tropical: { light: ['#b9d98a', '#b6d685', '#b8d787', '#bada8c'], dark: ['#507039', '#4d6d36', '#4f6e38', '#52723b'] },
};
export const groundIn = (climate: Climate, season: number, name: ThemeName): string => climate === 'mild' ? (GROUND[name][season]!.plains ?? THEMES[name].plains) : OTHER[climate][name][season]!;

const number = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number): string => { const [x, y] = [number(a), number(b)]; return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`; };
/** The colours of the land on the way from one season to another. */
export function themeBetween(from: number, to: number, t: number, name: ThemeName): Theme {
  const base = THEMES[name], a = { ...base, ...GROUND[name][from] }, b = { ...base, ...GROUND[name][to] }, out: Record<string, string> = { ...base };
  for (const key of ['plains', 'plains2', 'forest', 'hills', 'hills2', 'wetland', 'mountain', 'tundra', 'tundra2', 'road'] as const) out[key] = mix(a[key], b[key], t);
  return out as Theme;
}

type Leaves = readonly [tree: string, tree2: string];
const LEAVES: Record<ThemeName, { spring: Leaves; autumn: Record<'leafyA' | 'leafyB' | 'leafyC' | 'berryBush', Leaves> }> = {
  light: { spring: ['#6a9f48', '#92c465'], autumn: { leafyA: ['#b0622d', '#d88c3f'], leafyB: ['#b08a2b', '#dab74e'], leafyC: ['#96482f', '#c16c45'], berryBush: ['#8c6a35', '#b28b48'] } },
  dark: { spring: ['#3a6128', '#54803f'], autumn: { leafyA: ['#74401f', '#9a602c'], leafyB: ['#75591d', '#9a7c34'], leafyC: ['#663022', '#8a4a31'], berryBush: ['#5d4523', '#7b5f33'] } },
};
const BARK = { light: '#7d5b43', dark: '#4d392b' }, EARTH = { light: '#a98458', dark: '#63503a' }, SNOW = { light: '#f8fbfc', dark: '#ccd5da' };

/** How deep snow lies on each thing, in map units. */
const CAPS: Partial<Record<SpriteName, number>> = {
  tent: 6, hut: 8.5, storehouse: 4, knappersHut: 6, smokehouse: 6, tannery: 6, weaverHut: 6.5, charcoalKiln: 5, hillA: 4, hillB: 3.4, hillC: 4,
  peakA: 12, peakB: 11, peakC: 9, log: 1.1, stump: 1.4, houseFrame: 1, housePosts: 1, reeds: 1.2, smallHouse: 3,
};
const SEASONAL: readonly SpriteName[] = ['leafyA', 'leafyB', 'leafyC', 'firA', 'firB', 'berryBush', 'grass', 'field', 'reeds', ...(Object.keys(CAPS) as SpriteName[])];

type Draw = (pen: Pen) => void;
const plain = (name: SpriteName, more: Ground = {}): Draw => (pen) => SPRITES[name].draw(new Pen(pen.c, { ...pen.t, ...more }));
/** Trunk and boughs, with snow along them. */
const bare = (tall: number, snow: string, bark: string): Draw => (pen) => {
  pen.ellipse(pen.t.shadow, 3, 2, 8, 3);
  const boughs = [[0, 2, 0, -9 * tall], [0, -4, -6, -12 * tall], [0, -6, 6, -13 * tall], [0, -9 * tall, -2.4, -18 * tall], [0, -9 * tall, 3.2, -17 * tall], [-3.4, -8.6 * tall, -8, -9 * tall], [3.4, -9.8 * tall, 8.2, -9.6 * tall], [-4.4, -10 * tall, -5.2, -15 * tall], [4.6, -11 * tall, 5.8, -16 * tall]] as const;
  boughs.forEach((b, i) => pen.line(bark, i === 0 ? 2.4 : i < 3 ? 1.6 : 1.1, ...b));
  boughs.slice(1).forEach(([a, b, c, d]) => pen.line(snow, 0.9, a + (c - a) * 0.35, b + (d - b) * 0.35 - 0.9, c, d - 0.9));
};

/** What a thing looks like in a season. Undefined where nothing changes. */
function drawn(name: SpriteName, season: number, which: ThemeName): Draw | undefined {
  const leaves = LEAVES[which], [snow, bark, earth] = [SNOW[which], BARK[which], EARTH[which]], of = ([tree, tree2]: Leaves): Ground => ({ tree, tree2 });
  if (name === 'leafyA' || name === 'leafyB' || name === 'leafyC') {
    if (season === 0) return (pen) => { plain(name, of(leaves.spring))(pen); if (name === 'leafyB') for (const [x, y] of [[-6, -9], [-2, -12], [2, -7], [5, -12], [-4, -5], [7, -8]] as const) pen.circle(which === 'light' ? '#fbeef0' : '#c9b6ba', x, y, 1.05); };
    return season === 2 ? plain(name, of(leaves.autumn[name])) : bare(name === 'leafyB' ? 0.88 : 1, snow, bark);
  }
  if (name === 'firA' || name === 'firB') return season === 3 ? (pen) => { pen.c.scale(1, name === 'firA' ? 1 : 0.86); SPRITES.snowFir.draw(new Pen(pen.c, { ...pen.t, snow })); } : undefined;
  if (name === 'berryBush') {
    if (season === 3) return (pen) => { pen.ellipse(pen.t.shadow, 2, 2.4, 8, 2.8); for (const [x, y] of [[-8, -5], [-4.6, -9], [0, -11], [4.4, -9], [8, -5]] as const) { pen.line(bark, 1.2, 0, 2, x, y); pen.line(snow, 0.9, x * 0.5, y * 0.5 - 1, x, y - 0.9); } };
    return (pen) => {
      const [tree, tree2] = season === 0 ? leaves.spring : leaves.autumn.berryBush, at = (dots: readonly (readonly [number, number])[], ink: string, r: number): void => dots.forEach(([x, y]) => pen.circle(ink, x, y, r));
      for (const [x, y, r] of [[-4.4, -2, 5.2], [4.4, -2, 5], [0, -6, 6]] as const) { pen.circle(tree, x, y, r); pen.circle(tree2, x - r * 0.25, y - r * 0.3, r * 0.66); }
      if (season === 0) at([[-5.4, -3.4], [-1.2, -8], [2.8, -4.4], [6, -1.6], [-1.6, -1]], which === 'light' ? '#ffffff' : '#c9cfc9', 0.9); else at([[-1.2, -8], [6, -1.6]], '#b8433a', 1.1);
    };
  }
  if (name === 'grass') {
    if (season === 0) return (pen) => { pen.line(pen.t.tree2, 0.9, -1.5, -3.6, 0, 0, 1.5, -3.6); pen.circle(which === 'light' ? '#fffdf2' : '#c8c9bd', -1.6, -4.2, 1); pen.circle('#e6b93f', 1.6, -3.9, 0.9); };
    return season === 2 ? (pen) => pen.line(which === 'light' ? '#b9994f' : '#8f7a45', 1, -1.5, -4, 0, 0, 1.5, -4) : (pen) => { pen.ellipse(snow, 0, 0, 3.6, 1.5); pen.line(which === 'light' ? '#a79a76' : '#57584b', 0.8, -1, -3.2, 0, 0, 1.2, -2.8); };
  }
  if (name === 'field') return (pen) => {
    if (season === 2) { // Cut short, with sheaves standing on it.
      pen.rect(which === 'light' ? '#dfc888' : '#8b7847', -19, -13, 38, 26, 2); for (let y = -9; y < 12; y += 4.5) for (let x = -16; x < 17; x += 4) pen.line(pen.t.field2, 1, x, y, x + 1.6, y);
      for (const [x, y] of [[-11, -5], [2, -8], [12, -3], [-5, 6], [9, 8]] as const) { pen.ellipse(pen.t.shadow, x + 1, y + 1, 3.4, 1.2); pen.shape(pen.t.field, x - 2.8, y + 1, x - 1, y - 3, x - 2.6, y - 6, x + 2.6, y - 6, x + 1, y - 3, x + 2.8, y + 1); pen.line(pen.t.roof2, 0.9, x - 1.2, y - 2.8, x + 1.2, y - 2.8); }
      return;
    }
    pen.rect(season === 3 ? mix(earth, snow, 0.62) : earth, -19, -13, 38, 26, 2);
    for (let y = -9; y < 12; y += 4.5) { pen.line(season === 3 ? snow : pen.t.shadow, season === 3 ? 2 : 1.6, -17, y, 17, y); if (season === 0) for (let x = -15; x < 17; x += 4) pen.line(leaves.spring[1], 1.1, x, y, x + 0.6, y - 2); }
  };
  if (season !== 3) return name === 'reeds' && season === 2 ? plain(name, { tree: which === 'light' ? '#a98d46' : '#77632f' }) : undefined;
  const deep = CAPS[name]; if (!deep) return undefined;
  return (pen) => { plain(name, name.startsWith('hill') || name.startsWith('peak') ? GROUND[which][3] : {})(pen); };
}

/** Snow on everything that faces up: the shape, without the same shape a little lower. */
function snowOn(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, deep: number, ink: string): void {
  const cap = document.createElement('canvas'), low = Math.round(deep * ATLAS_SCALE); cap.width = w; cap.height = h; const k = cap.getContext('2d')!;
  k.drawImage(c.canvas, x, y, w, h, 0, 0, w, h); k.globalCompositeOperation = 'destination-out';
  // More than once, so that soft shadows go entirely.
  for (const dx of [0, -2, 2]) k.drawImage(c.canvas, x, y, w, h, dx, low, w, h);
  k.globalCompositeOperation = 'source-in'; k.fillStyle = ink; k.fillRect(0, 0, w, h); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cap, x, y);
}

/** The game's sheet of drawings, in the season that is asked for. */
export class SeasonSheet {
  #atlas: Atlas; #sheet: HTMLCanvasElement; #made = new Map<string, HTMLCanvasElement>();
  constructor(atlas: Atlas) { this.#atlas = atlas; this.#sheet = atlas.whole.source.resource as HTMLCanvasElement; }
  of(season: number, name: ThemeName): HTMLCanvasElement {
    const key = `${name}${season}`, known = this.#made.get(key); if (known) return known;
    const canvas = document.createElement('canvas');
    if (season === 1) { this.#atlas.paint(THEMES[name]); canvas.width = this.#sheet.width; canvas.height = this.#sheet.height; canvas.getContext('2d')!.drawImage(this.#sheet, 0, 0); }
    else {
      const summer = this.of(1, name); canvas.width = summer.width; canvas.height = summer.height; const c = canvas.getContext('2d')!; c.drawImage(summer, 0, 0); const pen = new Pen(c, THEMES[name]);
      for (const each of SEASONAL) {
        const draw = drawn(each, season, name); if (!draw) continue; const { frame } = this.#atlas.textures[each], [left, top] = SPRITES[each].box;
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(frame.x, frame.y, frame.width, frame.height); c.save(); c.beginPath(); c.rect(frame.x, frame.y, frame.width, frame.height); c.clip();
        c.setTransform(ATLAS_SCALE, 0, 0, ATLAS_SCALE, frame.x - left * ATLAS_SCALE, frame.y - top * ATLAS_SCALE); draw(pen); c.restore();
        const deep = season === 3 && CAPS[each]; if (deep) snowOn(c, frame.x, frame.y, frame.width, frame.height, deep, SNOW[name]);
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    this.#made.set(key, canvas); return canvas;
  }
  /** One season gives way to the next: leaves thin out while the snow comes. */
  show(from: number, to: number, t: number, name: ThemeName): void {
    const a = this.of(from, name), b = this.of(to, name), c = this.#sheet.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, a.width, a.height);
    c.globalAlpha = 1 - t; c.drawImage(a, 0, 0); if (t > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = t; c.drawImage(b, 0, 0); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; this.#atlas.whole.source.update();
  }
}
