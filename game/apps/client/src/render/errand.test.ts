import { expect, it } from 'vitest';
import { Errand } from './errand.ts';

it('goes there, works, comes back and rests, again and again', () => {
  const errand = new Errand([10, 5, 20, 1], 0);
  const legs = Array.from({ length: 37 }, () => {
    const { leg } = errand;
    errand.pass(1);
    return leg;
  });
  expect([0, 1, 2, 3].map((leg) => legs.filter((each) => each === leg).length)).toEqual([
    11, 5, 20, 1,
  ]);
});

it('begins as if it had gone on before', () => {
  const errand = new Errand([10, 5, 20, 1], 36 * 4 + 20);
  expect([errand.leg, errand.share]).toEqual([2, 0.25]);
});

it('stays as far along when the way becomes longer', () => {
  const errand = new Errand([10, 5, 20, 1], 20);
  errand.change([30, 5, 60, 1]);
  expect([errand.leg, errand.share]).toEqual([2, 0.25]);
});
