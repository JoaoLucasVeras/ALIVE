export interface BoxSize {
  width: number;
  /** Keeps its place when there is too little room. */
  urgent: boolean;
}

/**
 * Which boxes of a row can be shown whole. When not all fit, `more` is kept free for the button
 * with the rest. Urgent boxes get a place first, then the others from the left. The order of the
 * row itself never changes.
 */
export function fitBoxes(
  boxes: readonly BoxSize[],
  room: number,
  { gap, more }: { gap: number; more: number },
): boolean[] {
  const all = boxes.reduce((sum, { width }) => sum + width + gap, -gap);
  if (all <= room) return boxes.map(() => true);
  let left = room - more;
  const shown = boxes.map(() => false);
  for (const urgent of [true, false]) {
    for (const [i, box] of boxes.entries()) {
      if (box.urgent !== urgent) continue;
      // The first that does not fit ends the row, so a small box never jumps ahead of a larger one.
      if (box.width + gap > left) return shown;
      left -= box.width + gap;
      shown[i] = true;
    }
  }
  return shown;
}
