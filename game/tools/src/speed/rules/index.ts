import type { Row, System, World } from '@alive/sim';
import type { Catalogue } from '../catalogue.ts';
import type {
  Civilisation,
  Region,
  Settlement,
  Store,
  TestGame,
  TestWorld,
} from '../test-world.ts';
import { assignWork, craft, eat, gather, grow, keepStores, research } from './economy.ts';
import { moveAll } from './movers.ts';
import { plan } from './plan.ts';
import { countVictory, fight, keepDeals } from './relations.ts';
import { findNearby, lookAround, regrow, settleOwner } from './territory.ts';

/** `step` knows only the plain world. Every world here is made by `makeTestGame`. */
const test = (world: World): TestWorld => world as unknown as TestWorld;

function sliced<T extends Row>(
  name: string,
  rows: (world: TestWorld) => readonly T[],
  run: (world: TestWorld, row: T) => void,
): System {
  return {
    name,
    every: 'day, in slices',
    rows: (world) => rows(test(world)),
    run: (world, row) => run(test(world), row as T),
  };
}

/** A stand-in for every system of docs/ENGINE_DESIGN.md, in its order. */
export function standIns({ world, ground }: TestGame, catalogue: Catalogue): System[] {
  const nearby = findNearby(world, ground);
  const civs = (w: TestWorld): Civilisation[] => w.civilisations;
  const places = (w: TestWorld): Settlement[] => w.settlements;
  const regions = (w: TestWorld): Region[] => w.regions;
  const stores = (w: TestWorld): Store[] => w.stores;
  return [
    { name: 'movers', every: 'tick', run: (w) => moveAll(test(w), ground) },
    sliced('civilisation AI', civs, (w, civ) => plan(w, ground, catalogue, civ)),
    sliced('labour', places, (_, place) => assignWork(place)),
    sliced('gathering', places, (w, place) => gather(w, catalogue, place)),
    sliced('crafting', places, (w, place) => craft(w, catalogue, place)),
    sliced('stores', stores, (w, store) => keepStores(w, catalogue, store)),
    sliced('eating', places, (w, place) => eat(w, catalogue, place)),
    sliced('population', places, (_, place) => grow(place)),
    sliced('research', civs, (w, civ) => research(w, catalogue, civ)),
    sliced('territory', regions, (w, region) => settleOwner(w, nearby, region)),
    sliced('fog', civs, (w, civ) => lookAround(w, nearby, civ)),
    sliced('diplomacy', civs, keepDeals),
    sliced('war', civs, (w, civ) => fight(w, ground, civ)),
    sliced('environment', regions, (_, region) => regrow(region)),
    sliced('victory', civs, countVictory),
  ];
}
