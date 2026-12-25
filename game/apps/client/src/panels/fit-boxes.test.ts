import { describe, expect, it } from 'vitest';
import { fitBoxes } from './fit-boxes.ts';

const row = (...widths: number[]) => widths.map((width) => ({ width, urgent: false }));
const size = { gap: 6, more: 40 };

describe('the boxes of the top bar', () => {
  it('are all shown when they fit to the pixel', () => {
    expect(fitBoxes(row(100, 100), 206, size)).toEqual([true, true]);
    expect(fitBoxes(row(100, 100), 205, size)).toEqual([true, false]);
    expect(fitBoxes([], 0, size)).toEqual([]);
  });

  it('leave room for the button with the rest', () => {
    expect(fitBoxes(row(100, 100, 100), 252, size)).toEqual([true, true, false]);
    expect(fitBoxes(row(100, 100, 100), 251, size)).toEqual([true, false, false]);
  });

  it('keep a warning in sight, wherever it is in the row', () => {
    const boxes = row(100, 100, 100, 120);
    boxes[3] = { width: 120, urgent: true };
    expect(fitBoxes(boxes, 280, size)).toEqual([true, false, false, true]);
    expect(fitBoxes(boxes, 170, size)).toEqual([false, false, false, true]);
  });

  it('never let a small box jump ahead of a larger one', () => {
    expect(fitBoxes(row(50, 200, 20), 150, size)).toEqual([true, false, false]);
  });

  it('may all go behind the button on a very narrow screen', () => {
    expect(fitBoxes(row(100, 50), 60, size)).toEqual([false, false]);
  });
});
