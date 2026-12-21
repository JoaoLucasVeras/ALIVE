/**
 * Fixed-point numbers. Every quantity in the game is a whole number of thousandths: 1.5 is
 * stored as 1500. Whole numbers give the same result on every computer.
 *
 * `mul`, `div` and `percent` round toward zero: 2.0009 becomes 2.000 and -2.0009 becomes -2.000.
 */
declare const fxBrand: unique symbol;
export type Fx = number & { readonly [fxBrand]: true };

export const SCALE = 1000;

/** Every result passes through here. Beyond 2^53 whole numbers stop being exact. */
function checked(value: number): Fx {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Fixed-point result out of range: ${value}`);
  }
  // Turns -0 into 0, which would otherwise be a second way to write zero.
  return (value + 0) as Fx;
}

/** Whole part of a / b for whole numbers, rounded toward zero, with no fractional step. */
function wholeDivide(a: number, b: number): number {
  return (a - (a % b)) / b;
}

/** Writes a number as fixed point: `fx(1.5)` is 1500. At most three decimals. */
export function fx(value: number): Fx {
  const scaled = Math.round(value * SCALE);
  if (scaled / SCALE !== value) {
    throw new RangeError(`Fixed-point numbers have at most three decimals: ${value}`);
  }
  return checked(scaled);
}

export function add(a: Fx, b: Fx): Fx {
  return checked(a + b);
}

export function sub(a: Fx, b: Fx): Fx {
  return checked(a - b);
}

export function mul(a: Fx, b: Fx): Fx {
  // Splitting the larger factor keeps every step exact whenever the answer itself fits.
  const [large, small] = Math.abs(a) >= Math.abs(b) ? [a, b] : [b, a];
  const rest = large % SCALE;
  const whole = (large - rest) / SCALE;
  return checked(checked(whole * small) + wholeDivide(checked(rest * small), SCALE));
}

export function div(a: Fx, b: Fx): Fx {
  if (b === 0) throw new RangeError('Fixed-point division by zero');
  const rest = a % b;
  const whole = (a - rest) / b;
  return checked(checked(whole * SCALE) + wholeDivide(checked(rest * SCALE), b));
}

/** A whole-number percentage of a value: `percent(fx(10), 50)` is `fx(5)`. */
export function percent(value: Fx, percentage: number): Fx {
  if (!Number.isInteger(percentage)) {
    throw new RangeError(`Percentages are whole numbers: ${percentage}`);
  }
  return mul(value, checked(percentage * (SCALE / 100)));
}

export function min(a: Fx, b: Fx): Fx {
  return a <= b ? a : b;
}

export function max(a: Fx, b: Fx): Fx {
  return a >= b ? a : b;
}

/** For display only. Never put the result back into the game state. */
export function toNumber(value: Fx): number {
  return value / SCALE;
}
