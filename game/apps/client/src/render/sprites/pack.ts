export interface Size {
  width: number;
  height: number;
}

/** Empty pixels between sprites, so they do not bleed into each other when shrunk. */
const GAP = 8;

/** Places rectangles on shelves, tallest first. Places come back in the order given. */
export function pack(
  sizes: readonly Size[],
  width: number,
): { places: { x: number; y: number }[]; height: number } {
  const places = sizes.map(() => ({ x: 0, y: 0 }));
  const order = sizes.map((size, index) => ({ ...size, index }));
  order.sort((a, b) => b.height - a.height || a.index - b.index);
  let x = GAP;
  let y = GAP;
  let shelf = 0;
  for (const item of order) {
    if (item.width + 2 * GAP > width) throw new RangeError('A sprite is wider than the atlas');
    if (x + item.width + GAP > width) {
      x = GAP;
      y += shelf + GAP;
      shelf = 0;
    }
    places[item.index] = { x, y };
    x += item.width + GAP;
    shelf = Math.max(shelf, item.height);
  }
  return { places, height: y + shelf + GAP };
}
