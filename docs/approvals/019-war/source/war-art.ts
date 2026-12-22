import { PEOPLE, type PersonName } from '../../../../game/apps/client/src/render/sprites/people.ts';
import { Pen } from '../../../../game/apps/client/src/render/sprites/pen.ts';
import type { Sprite } from '../../../../game/apps/client/src/render/sprites/sprite.ts';
import { THEMES, type ThemeName } from '../../../../game/apps/client/src/theme.ts';
import { civColours, MORE } from '../../011-larger-world/source/art.ts';

/** The new drawings for war, in the style of the Stone era camp: the same people, with a spear and a shield. */
const WOOD = '#6b4a3a';
const iron = (pen: Pen): string => (pen.t.fog === THEMES.dark.fog ? MORE.dark : MORE.light).stone2;
function spear(pen: Pen, x: number, foot: number, lean: number, long = 17): void {
  const top = foot - long;
  pen.line(WOOD, 1, x, foot, x + lean, top);
  pen.shape(iron(pen), x + lean - 1.3, top + 0.6, x + lean * 1.25, top - 4, x + lean + 1.3, top + 0.6);
}
const fighter = (look: number, stride: number, lean: number, pack = false): Sprite => ({
  box: [-9, -20, 14, 9],
  draw(pen) {
    spear(pen, 3.6, 4, lean);
    PEOPLE[`person:${look}:${stride}` as PersonName].draw(pen);
    if (pack) { pen.ellipse(pen.t.field2, 0, -3, 4.4, 4); pen.ellipse(pen.t.field, -0.8, -4.4, 2.6, 1.8); return; }
    pen.circle(WOOD, -2.6, 0, 3.7);
    pen.circle(pen.t.accent, -2.6, 0, 3);
    pen.circle(iron(pen), -2.6, 0, 1);
  },
});
const ART: Record<string, Sprite> = {
  /** Carried by every group, in its people's colour. */
  banner: {
    box: [-4, -42, 20, 5],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 2, 5, 1.6);
      pen.line(WOOD, 1.8, 0, 2, 0, -39);
      pen.line(WOOD, 1.4, -2, -36, 15, -36);
      pen.path(pen.t.accent, 'M0.8 -36L14 -36L14 -17L7.4 -21.5L0.8 -17Z');
      pen.path(pen.t.shadow, 'M10 -36L14 -36L14 -17L10 -19.8Z');
      pen.circle(pen.t.labelHalo, 7.2, -29.6, 2.8);
      pen.circle(iron(pen), 0, -40, 1.6);
    },
  },
  whiteFlag: {
    box: [-4, -42, 20, 5],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 2, 5, 1.6);
      pen.line(WOOD, 1.8, 0, 2, 0, -39);
      pen.path(pen.t.snow, 'M0.8 -38Q8 -41 16 -37L14 -31L16 -25Q8 -28 0.8 -25Z');
      pen.path(pen.t.shadow, 'M11 -38.6Q14 -38 16 -37L14 -31L16 -25Q13.6 -26 11 -26.4Z');
    },
  },
  /** Sharpened stakes, where two peoples at war meet. */
  stakes: {
    box: [-9, -13, 11, 5],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 1.5, 2, 8, 2);
      for (const [a, b] of [[-6, -2.4], [5.4, 1.8], [-1, 0]] as const) { pen.line(WOOD, 1.7, a, 2, b, -10); pen.line(pen.t.wall, 1.7, b + (a - b) * 0.12, -8.6, b, -10); }
      pen.line(pen.t.roof2, 1.3, -6.4, -2.4, 6, -2.4);
    },
  },
  /** A woven screen to stand behind, outside a place that is shut in. */
  screen: {
    box: [-9, -14, 12, 5],
    draw(pen) {
      pen.ellipse(pen.t.shadow, 2, 2, 8, 2);
      pen.line(WOOD, 1.3, 5, 2, 1, -7);
      pen.rect(pen.t.field2, -7, -11, 12, 13, 1.6);
      for (const y of [-8, -4.6, -1.2]) pen.line(pen.t.shadow, 1.1, -6.4, y, 4.4, y);
      for (const x of [-4, -0.6, 2.8]) pen.line(pen.t.roof2, 0.7, x, -10.6, x, 1.6);
    },
  },
  /** The mark of a war, on maps seen from far away. */
  war: {
    box: [-14, -14, 14, 14],
    draw(pen) {
      pen.circle(pen.t.labelHalo, 0, 0, 13);
      pen.circle(pen.t.label, 0, 0, 10.6);
      for (const s of [-1, 1]) { pen.line(pen.t.uiSolid, 1.6, s * 5.6, 6, s * -3.4, -4); pen.shape(pen.t.uiSolid, s * -6.4, -7.4, s * -5, -2.6, s * -1.8, -5.4); }
    },
  },
};
for (let look = 0; look < 10; look++) for (let stride = 0; stride < 6; stride++) {
  ART[`fighter:${look}:${stride}`] = fighter(look, stride, 1.4);
  ART[`thrust:${look}:${stride}`] = fighter(look, stride, 7);
  ART[`carrier:${look}:${stride}`] = fighter(look, stride, 1.4, true);
}
const SHARP = [5, 1.7, 0.6];
let theme: ThemeName = 'light';
let made = new Map<string, HTMLCanvasElement[]>();
export function useWarTheme(name: ThemeName): void { theme = name; made = new Map(); }
/** Draws one of these, in the colour of a people. `turn` is -1 to face left. */
export function putWar(c: CanvasRenderingContext2D, name: string, civ: number, x: number, y: number, size: number, zoom: number, turn = 1): void {
  const sprite = ART[name]!, [l, t, r, b] = sprite.box, key = `${name}@${civ}`;
  let levels = made.get(key);
  if (!levels) {
    levels = SHARP.map((s) => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((r - l) * s); canvas.height = Math.ceil((b - t) * s);
      const g = canvas.getContext('2d')!;
      g.setTransform(s, 0, 0, s, -l * s, -t * s);
      sprite.draw(new Pen(g, { ...THEMES[theme], accent: civColours(theme)[civ]! }));
      return canvas;
    });
    made.set(key, levels);
  }
  const need = zoom * size;
  c.save();
  c.translate(x, y); c.scale(turn * size, size);
  c.drawImage(levels[need > 1.7 ? 0 : need > 0.6 ? 1 : 2]!, l, t, r - l, b - t);
  c.restore();
}
