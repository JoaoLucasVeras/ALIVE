import type { Pen } from './pen.ts';
import { icon } from './resource-icons.ts';
import type { Sprite } from './sprite.ts';

const WHITE = '#ffffff';

/** A white drawing on a round badge in the accent colour. */
const tier = (draw: (pen: Pen) => void): Sprite =>
  icon((pen) => {
    pen.circle(pen.t.accent, 0, 0, 10);
    draw(pen);
  });

function roof(pen: Pen, x: number, size: number): void {
  const floor = 5;
  pen.rect(WHITE, x - size * 0.7, floor - size, size * 1.4, size);
  pen.shape(WHITE, x - size, floor - size, x, floor - size * 2, x + size, floor - size);
}

export const TIER_ICONS = {
  camp: tier((pen) => {
    pen.shape(WHITE, -5.4, 4.6, 0, -5.6, 5.4, 4.6);
    pen.shape(pen.t.accent, -1.6, 4.6, 0, 0.6, 1.6, 4.6);
  }),
  village: tier((pen) => {
    roof(pen, -3, 3.4);
    roof(pen, 3.8, 2.6);
  }),
  town: tier((pen) => {
    roof(pen, -5.2, 2.2);
    roof(pen, 0, 4.2);
    roof(pen, 5.2, 2.2);
  }),
  city: tier((pen) => {
    pen.rect(WHITE, -7, -0.6, 3, 5.6);
    pen.rect(WHITE, -3.2, -6, 3.2, 11);
    pen.rect(WHITE, 0.8, -3.4, 3, 8.4);
    pen.rect(WHITE, 4.6, 0.6, 2.6, 4.4);
  }),
} satisfies Record<string, Sprite>;

/** A white drawing on a square badge. Each role has its own colour. */
const role = (ink: (pen: Pen) => string, draw: (pen: Pen) => void): Sprite =>
  icon((pen) => {
    pen.rect(ink(pen), -10, -10, 20, 20, 5);
    draw(pen);
  });

export const ROLE_ICONS = {
  farming: role(
    () => '#b8922f',
    (pen) => {
      pen.line(WHITE, 1.5, 0, 7, 0, -6);
      for (const y of [-3.4, 0, 3.4]) pen.line(WHITE, 1.7, -3.6, y - 2.6, 0, y, 3.6, y - 2.6);
    },
  ),
  timber: role(
    () => '#4f7d39',
    (pen) => {
      pen.line(WHITE, 1.9, -4, 7, 2.4, -5);
      pen.shape(WHITE, -0.4, -7, 5.4, -4, 6.8, 2.2, 1.2, -0.8);
    },
  ),
  mining: role(
    () => '#857561',
    (pen) => {
      pen.line(WHITE, 1.9, -5, 7, 2.4, -3);
      pen.curve(WHITE, 2.2, -4, -5.6, 4, -6, 6.4, 2.6);
    },
  ),
  tradePort: role(
    () => '#3f8fc4',
    (pen) => {
      pen.line(WHITE, 1.6, 0, -3.6, 0, 6);
      pen.ring(WHITE, 1.5, 0, -5.4, 1.6);
      pen.line(WHITE, 1.6, -3.4, -1.2, 3.4, -1.2);
      pen.curve(WHITE, 1.8, -5.6, 1.6, 0, 10.6, 5.6, 1.6);
    },
  ),
  learning: role(
    () => '#5f6fae',
    (pen) => {
      pen.shape(WHITE, -0.7, -3.6, -7, -5.4, -7, 3.8, -0.7, 5.8);
      pen.shape(WHITE, 0.7, -3.6, 7, -5.4, 7, 3.8, 0.7, 5.8);
    },
  ),
  culture: role(
    (pen) => pen.t.rival2,
    (pen) => {
      pen.shape(WHITE, -6, -5, 6, -5, 5, 2.6, 0, 7, -5, 2.6);
      pen.circle(pen.t.rival2, -2.6, -1.4, 1.1);
      pen.circle(pen.t.rival2, 2.6, -1.4, 1.1);
      pen.curve(pen.t.rival2, 1.3, -2.6, 2, 0, 4.8, 2.6, 2);
    },
  ),
} satisfies Record<string, Sprite>;
