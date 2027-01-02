import type { Hardship } from '@alive/sim';
import { DESIGN } from '../session/design-data.ts';

/** How a drought or flood shows at a moment. Nothing of it shows at 0. */
export interface HardMoment {
  /** How dry the land is, from 0 to 1. */
  dry: number;
  /** How far the water has come over the banks. */
  level: number;
  /** How much the soil shows that the water left. */
  soil: number;
  /** Young green stands on that soil. Not in the cold half of the year. */
  sprouts: boolean;
}

/** From the warning until it strikes the signs grow: dust, or a rising river. */
const WARNING = DESIGN.defaults.disasters.warningDays;
const SOIL_DAYS = DESIGN.defaults.disasters.floodSoil.days;
const { daysPerSeason, daysPerYear } = DESIGN.defaults.time;
/** So many steps are too small to see, and nothing is drawn anew for every picture. */
const STEPS = 50;

const part = (x: number, from: number, to: number): number =>
  Math.min(1, Math.max(0, (x - from) / (to - from)));
const ease = (x: number): number => x * x * (3 - 2 * x);
const inSteps = (x: number): number => Math.round(x * STEPS) / STEPS;

/** As in the approved mockup. `days` is the time since the game began, whole or not. */
export function hardMomentAt({ kind, starts, ends }: Hardship, days: number): HardMoment {
  const since = days - starts;
  const after = days - ends;
  if (kind === 'drought') {
    const comes = 0.34 * part(since, -WARNING, 0) + 0.66 * ease(part(since, 0, 5));
    return {
      dry: inSteps(comes * (1 - ease(part(after, 0, 5)))),
      level: 0,
      soil: 0,
      sprouts: false,
    };
  }
  const comes = 0.42 * part(since, -WARNING, 0) + 0.58 * ease(part(since, 0, 2));
  // First the young green covers some of the soil, and then it fades as its strength does.
  const shows = part(after, 0, 1.5) * (1 - 0.55 * part(after, 4, 8));
  const soil = inSteps(shows * (1 - part(after, 8, SOIL_DAYS)));
  return {
    dry: 0,
    level: soil > 0 || after >= 1 ? 0 : inSteps(comes * (1 - ease(part(after, -2, 1)))),
    soil,
    sprouts: soil > 0 && days % daysPerYear < 2 * daysPerSeason,
  };
}
