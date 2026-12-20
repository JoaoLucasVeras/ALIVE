import { expect, it } from 'vitest';
import { pack } from './pack.ts';

it('places every sprite inside the atlas with space between them', () => {
  const sizes = Array.from({ length: 60 }, (_, i) => ({
    width: 20 + ((i * 37) % 90),
    height: 15 + ((i * 53) % 70),
  }));
  const { places, height } = pack(sizes, 512);
  const boxes = sizes.map((size, i) => ({ ...size, ...(places[i] ?? { x: -1, y: -1 }) }));
  for (const [i, a] of boxes.entries()) {
    expect(a.x >= 8 && a.y >= 8 && a.x + a.width <= 504 && a.y + a.height <= height - 8).toBe(true);
    for (const b of boxes.slice(i + 1)) {
      const apart =
        a.x + a.width + 8 <= b.x ||
        b.x + b.width + 8 <= a.x ||
        a.y + a.height + 8 <= b.y ||
        b.y + b.height + 8 <= a.y;
      expect(apart).toBe(true);
    }
  }
});

it('refuses a sprite that cannot fit', () => {
  expect(() => pack([{ width: 600, height: 10 }], 512)).toThrow('wider');
});
