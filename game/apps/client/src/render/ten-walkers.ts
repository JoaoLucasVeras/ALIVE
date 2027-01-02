import { cosmeticRandom } from './sample-map.ts';

/** How far ten people on the way walk beside it, in map units, and who is how far behind the first. */
export const TEN_WALKERS = Array.from({ length: 10 }, (_, person) => ({
  side: (person % 2 ? 1 : -1) * (3 + cosmeticRandom(person * 77 + 5)() * 5),
  behind: person * 6.4,
}));
