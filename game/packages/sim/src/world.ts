import type { GameData } from '@alive/data';
import type { GridSize } from '@alive/hex';
import type { GameMap, LandShape, MapSize } from '@alive/mapgen';
import { checkMap, generateMap, USUAL_MAP } from '@alive/mapgen';
import type { Civilisation } from './civilisation.ts';
import { createCivilisation } from './civilisation.ts';
import type { Deposit } from './deposit.ts';
import { createDeposits } from './deposit.ts';
import type { Disaster } from './disasters.ts';
import type { Fx } from './fx.ts';
import { fx } from './fx.ts';
import type { Mover } from './mover.ts';
import type { OpeningChoices } from './opening.ts';
import { checkOpening } from './opening.ts';
import type { Region } from './region.ts';
import { createRegion } from './region.ts';
import type { Road } from './roads.ts';
import type { RngStreams } from '@alive/data/rng';
import { createStreams } from '@alive/data/rng';
import type { Settlement } from './settlement.ts';
import type { Store } from './store.ts';

/** A row of a table. Tables are always sorted by id. Later tasks add each table's fields. */
export interface Row {
  id: number;
}

export interface WorldSettings {
  seed: number;
  /** How many peoples play, rivals included. A generated map takes no more than its size allows. */
  civilisations: number;
  /** How large the generated map is. Medium when left out. */
  size?: MapSize;
  /** How its land lies. One continent when left out. */
  shape?: LandShape;
  /**
   * What each people chose before the game, by civilisation. A people without choices starts with
   * everything Normal and the middle way of life, as rivals do.
   */
  openings?: readonly OpeningChoices[];
}

/**
 * The whole state of one game, as plain data: whole numbers, text, true/false, lists and
 * objects. It can be saved as JSON and loaded back without losing anything.
 */
export interface World {
  dataVersion: number;
  seed: number;
  /** Ticks finished since the game began. 20 ticks make a day. */
  tick: number;
  rng: RngStreams;
  /** The map's size. A region's id is its place on it, read row by row. */
  size: GridSize;
  regions: Region[];
  /** The regions of the land across the ocean, in order. Nobody starts there. */
  overseas: number[];
  /** Where each people begins, by civilisation. Empty on a hand-made map that does not say. */
  starts: number[];
  /** Where the small independent peoples live, in order. */
  independents: number[];
  /** What runs down as it is used. Sorted by region, then by resource. */
  deposits: Deposit[];
  /** Their ids count up from 0, without gaps. */
  civilisations: Civilisation[];
  settlements: Settlement[];
  /** Sorted by id, so by the regions they start in. */
  roads: Road[];
  stores: Store[];
  movers: Mover[];
  deals: Row[];
  /** The droughts and floods of these years. Sorted by id. */
  events: Disaster[];
  /** Used only by the dummy system. Goes away with it. */
  dummy: Fx[];
}

/**
 * A new world: every region of the map as nature made it, and peoples who hold nothing and have
 * seen nothing. The map is generated from the seed, unless a map made by hand is given. The same
 * settings and map always give the same world.
 */
export function createWorld(
  settings: WorldSettings,
  data: Pick<GameData, 'schemaVersion' | 'resources' | 'deposits'>,
  handMade?: GameMap,
): World {
  const { seed, civilisations, openings = [] } = settings;
  const { size = USUAL_MAP.size, shape = USUAL_MAP.shape } = settings;
  if (!Number.isSafeInteger(civilisations) || civilisations < 1) {
    throw new RangeError(`A world needs at least one civilisation: ${civilisations}`);
  }
  if (openings.length > civilisations) {
    throw new RangeError(`Choices for ${openings.length} peoples, but only ${civilisations} play`);
  }
  openings.forEach((choices, id) => {
    const refusal = checkOpening(choices);
    if (refusal) throw new RangeError(`The choices of people ${id} are not allowed: ${refusal}`);
  });
  const rng = createStreams(seed);
  const map = handMade ?? generateMap({ size, shape, civilisations }, rng.map, data.resources);
  checkMap(map);
  if (map.starts.length > 0 && map.starts.length < civilisations) {
    throw new RangeError(
      `The map has starts for ${map.starts.length} peoples, not ${civilisations}`,
    );
  }
  const regions = map.regions.map((land) => createRegion(land, civilisations));
  return {
    dataVersion: data.schemaVersion,
    seed,
    tick: 0,
    rng,
    size: { cols: map.size.cols, rows: map.size.rows },
    regions,
    overseas: [...map.overseas],
    starts: map.starts.slice(0, civilisations),
    independents: [...map.independents],
    deposits: createDeposits(regions, data, seed),
    civilisations: Array.from({ length: civilisations }, (_, id) =>
      createCivilisation(id, openings[id]),
    ),
    settlements: [],
    roads: [],
    stores: [],
    movers: [],
    deals: [],
    events: [],
    dummy: [fx(100), fx(100), fx(100), fx(100)],
  };
}
