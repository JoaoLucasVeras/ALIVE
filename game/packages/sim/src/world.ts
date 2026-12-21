import type { GameData } from '@alive/data';
import type { Fx } from './fx.ts';
import { fx } from './fx.ts';
import type { RngStreams } from './rng.ts';
import { createStreams } from './rng.ts';

/** A row of a table. Tables are always sorted by id. Later tasks add each table's fields. */
export interface Row {
  id: number;
}

export interface WorldSettings {
  seed: number;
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
  regions: Row[];
  deposits: Row[];
  civilisations: Row[];
  settlements: Row[];
  stores: Row[];
  movers: Row[];
  deals: Row[];
  events: Row[];
  /** Used only by the dummy system. Goes away with it. */
  dummy: Fx[];
}

export function createWorld(settings: WorldSettings, data: Pick<GameData, 'schemaVersion'>): World {
  return {
    dataVersion: data.schemaVersion,
    seed: settings.seed,
    tick: 0,
    rng: createStreams(settings.seed),
    regions: [],
    deposits: [],
    civilisations: [],
    settlements: [],
    stores: [],
    movers: [],
    deals: [],
    events: [],
    dummy: [fx(100), fx(100), fx(100), fx(100)],
  };
}
