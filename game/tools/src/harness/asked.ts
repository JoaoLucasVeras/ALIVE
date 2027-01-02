import { parseArgs } from 'node:util';
import type { LandShape, MapSize } from '@alive/mapgen';
import { LAND_SHAPES, MAP_SIZES, PEOPLES } from '@alive/mapgen';
import type { OpeningChoices } from '@alive/sim';
import { checkOpening, FOCUS_AREAS, LIFE_AREAS } from '@alive/sim';
import type { Run } from './summary.ts';

export interface Asked {
  run: Run;
  seeds: number[];
  /** The folder in `tools/results` that the files go to. */
  name: string;
  /** Only this world, and print it instead of a summary. The harness asks itself this. */
  only?: number;
}

export const USAGE = `npm run harness -- [options]
  --games 50          how many games
  --first 1           the number of the first world
  --years 20          how long each game is
  --size medium       ${MAP_SIZES.join(', ')}
  --shape continent   ${LAND_SHAPES.join(', ')}
  --peoples 5         how many peoples in each, if not the usual number for the size
  --choose technology=high,food=0
                      what every people chooses: an area that is low, normal or high
                      (${FOCUS_AREAS.join(', ')})
                      or a way of life that is 0, 1 or 2
                      (${LIFE_AREAS.join(', ')})
  --name latest       the folder in tools/results for the files`;

/** Reads what was typed, or says what is wrong with it. */
export function askedFor(args: readonly string[]): Asked | string {
  const usual = { games: '50', first: '1', years: '20', size: 'medium', shape: 'continent' };
  const text = { type: 'string' } as const;
  let typed;
  try {
    typed = parseArgs({
      args: [...args],
      options: {
        ...{ games: text, first: text, years: text, size: text, shape: text },
        ...{ peoples: text, choose: text, name: text, only: text },
      },
    }).values;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  const { size, shape, ...rest } = { ...usual, ...typed };
  if (!MAP_SIZES.includes(size as MapSize)) return `No such size: ${size}`;
  if (!LAND_SHAPES.includes(shape as LandShape)) return `No such shape: ${shape}`;
  const numbers = { peoples: String(PEOPLES[size as MapSize]), ...rest };
  for (const field of ['games', 'first', 'years', 'peoples'] as const) {
    if (!/^[1-9]\d{0,8}$/.test(numbers[field]))
      return `--${field} has to be a whole number above 0`;
  }
  const civilisations = Number(numbers.peoples);
  if (civilisations > PEOPLES[size as MapSize]) return `Too many peoples for a ${size} world`;
  const { name = 'latest', choose = '', only } = rest;
  // It becomes a folder, so it must not lead to another one.
  if (!/^[\w-]+$/.test(name)) return '--name can only have letters, numbers, - and _';
  const choices = choicesFrom(choose);
  if (typeof choices === 'string') return choices;
  const openings = Array.from({ length: civilisations }, () => choices);
  return {
    run: {
      settings: { size: size as MapSize, shape: shape as LandShape, civilisations, openings },
      years: Number(numbers.years),
      choices: choose === '' ? 'Everybody starts with the usual choices.' : `Everybody: ${choose}.`,
    },
    seeds: Array.from({ length: Number(numbers.games) }, (_, i) => Number(numbers.first) + i),
    name,
    ...(only !== undefined && { only: Number(only) }),
  };
}

function choicesFrom(text: string): OpeningChoices | string {
  const pairs = text === '' ? [] : text.split(',').map((pair) => pair.split('='));
  const isLife = (area: string | undefined): boolean => LIFE_AREAS.some((id) => id === area);
  const choices = {
    focus: Object.fromEntries(pairs.filter(([area]) => !isLife(area))),
    wayOfLife: Object.fromEntries(
      pairs.filter(([area]) => isLife(area)).map(([area, value]) => [area, Number(value || NaN)]),
    ),
  } as OpeningChoices;
  const refusal = checkOpening(choices);
  return refusal ? `These choices are not allowed (${refusal}): ${text}` : choices;
}
