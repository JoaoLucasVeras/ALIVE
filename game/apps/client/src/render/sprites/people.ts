import type { Sprite } from './sprite.ts';

export interface Look {
  cloak: string;
  pack: boolean;
  small: boolean;
}

const CLOAKS = ['#8a5a3c', '#6b4a3a', '#a06a45', '#5c5a4a', '#7a4f52'];

/** The ten people of the mockup, then three visitors. */
export const LOOKS: readonly Look[] = [
  ...Array.from({ length: 10 }, (_, i) => ({
    cloak: CLOAKS[i % 5] ?? '',
    pack: i % 3 === 0,
    small: i === 4 || i === 7,
  })),
  { cloak: '#4f6b78', pack: true, small: false },
  { cloak: '#75653f', pack: true, small: false },
  { cloak: '#4f6b78', pack: false, small: true },
];
/** The first of the visitors. */
export const VISITOR = 10;

/** How far the feet are apart, from standing still to a full step. */
export const STRIDES = 6;
type LookId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
type Stride = 0 | 1 | 2 | 3 | 4 | 5;
export type PersonName = `person:${LookId}:${Stride}`;

/** A person, with 0,0 near the waist. `swing` goes from 0, standing, to 1, a full step. */
function person({ cloak, pack, small }: Look, swing: number): Sprite {
  return {
    box: [-6, -12, 8, 9],
    draw(pen) {
      const k = small ? 0.72 : 1;
      const up = -swing * 1.1;
      const step = swing * 1.6;
      const skin = '#d9a57f';
      const dark = '#3d2f22';
      pen.ellipse(pen.t.shadow, 2, 5 * k, 4.2 * k, 1.8 * k);
      pen.line(dark, 1.4 * k, -1, up + 2, -1 + step, 5 * k);
      pen.line(dark, 1.4 * k, 1, up + 2, 1 - step, 5 * k);
      if (pack) pen.circle(pen.t.field2, 3 * k, up - 2 * k, 2.6 * k);
      const at = (x: number, y: number): string => `${x * k} ${up + y * k}`;
      pen.path(
        cloak,
        `M${at(-3.2, 3)}Q${at(-2.6, -4.5)} ${at(0, -5)}Q${at(2.6, -4.5)} ${at(3.2, 3)}Z`,
      );
      pen.circle(skin, 0, up - 6.4 * k, 2.1 * k);
      pen.c.beginPath();
      pen.c.arc(0, up - 7 * k, 2.1 * k, 3.1, 6.33);
      pen.c.fillStyle = dark;
      pen.c.fill();
    },
  };
}

export const PEOPLE = Object.fromEntries(
  LOOKS.flatMap((look, i) =>
    Array.from({ length: STRIDES }, (_, stride) => [
      `person:${i}:${stride}`,
      person(look, stride / (STRIDES - 1)),
    ]),
  ),
) as Record<PersonName, Sprite>;

/** The picture for a moment in the walk. Left and right steps look the same. */
export function personAt(look: number, phase: number | undefined): PersonName {
  const stride = phase === undefined ? 0 : Math.round(Math.abs(Math.sin(phase)) * (STRIDES - 1));
  return `person:${look as LookId}:${stride as Stride}`;
}
