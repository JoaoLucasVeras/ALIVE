import type { Refusal } from './check-command.ts';
import type { FocusArea, FocusLevel, Guidance, LifeArea, LifeChoice } from './guidance.ts';
import {
  FOCUS_AREAS,
  FOCUS_LEVELS,
  LIFE_AREAS,
  LIFE_CHOICES,
  MAX_HIGH_AREAS,
  startingGuidance,
} from './guidance.ts';

/** What one people chooses before the game begins. What is left out stays as it usually starts. */
export interface OpeningChoices {
  focus?: Partial<Record<FocusArea, FocusLevel>>;
  wayOfLife?: Partial<Record<LifeArea, LifeChoice>>;
}

/**
 * Why these choices are not allowed, or undefined when they are. The opening screens ask first, so
 * they can say why. The choices may come from another computer, so everything in them is checked.
 */
export function checkOpening(choices: OpeningChoices): Refusal | undefined {
  if (!isKnown(choices, ['focus', 'wayOfLife'])) return 'unknown value';
  const { focus = {}, wayOfLife = {} } = choices;
  if (!isKnown(focus, FOCUS_AREAS, FOCUS_LEVELS)) return 'unknown value';
  if (!isKnown(wayOfLife, LIFE_AREAS, LIFE_CHOICES)) return 'unknown value';
  const highs = FOCUS_AREAS.filter((area) => focus[area] === 'high').length;
  return highs > MAX_HIGH_AREAS ? 'two areas are already high' : undefined;
}

/** The guidance a people starts with: its own choices, and the usual start for the rest. */
export function applyOpening(choices: OpeningChoices): Pick<Guidance, 'focus' | 'wayOfLife'> {
  const { focus, wayOfLife } = startingGuidance();
  for (const area of FOCUS_AREAS) focus[area] = choices.focus?.[area] ?? focus[area];
  for (const area of LIFE_AREAS) wayOfLife[area] = choices.wayOfLife?.[area] ?? wayOfLife[area];
  return { focus, wayOfLife };
}

/** Whether this is an object with only these fields and, if given, only these values in them. */
function isKnown(value: unknown, fields: readonly string[], values?: readonly unknown[]): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([field, held]) =>
      fields.includes(field) && (!values || held === undefined || values.includes(held)),
  );
}
