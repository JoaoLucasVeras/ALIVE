import assert from 'node:assert/strict';
import { test } from 'node:test';
import { everythingReachable } from '../../../../game/packages/data/src/everything-reachable.ts';
import { fx } from '../../../../game/packages/data/src/fx.ts';
import type { GameData } from '../../../../game/packages/data/src/types.ts';
import { DATA, STUCK } from '../../021-seven-eras/source/eras.ts';
import { cost, kin, mayTake, PATHS, problems, strength, take, type Choice, type Paths } from './paths.ts';

const base = (era: string): number => DATA.eras.find((e) => e.id === era)!.researchCost;
const at = (era: string, p = PATHS) => p.ways.filter((w) => w.era === era);
const all = (p = PATHS): Choice[] => p.crossroads.reduce<Choice[]>((list, c) => list.flatMap((x) => at(c.era, p).map((w) => ({ ...x, [c.era]: w.id }))), [{}]);
const spent = (choice: Choice): number => PATHS.crossroads.reduce((n, { era }) => n + cost(PATHS, Object.fromEntries(Object.entries(choice).filter(([e]) => e !== era)), choice[era]!, base(era)), 0) / 1000;
/** The design data with the ways added, and report 021's rule for the first late buildings. */
const withWays = (overseas: boolean): GameData => ({
  ...DATA,
  technologies: [...DATA.technologies.filter((t) => overseas || !t.needsRegion), ...PATHS.ways.map((w) => ({ ...DATA.technologies[0]!, id: w.id, era: 'paths', signature: false, requires: [w.requires], needs: [{ good: w.needs, qty: fx(1) }], needsRegion: null }))],
  buildings: DATA.buildings.map((b) => (STUCK.includes(b.era) ? { ...b, costs: [...b.costs, DATA.buildings.find((x) => x.era === DATA.eras[DATA.eras.findIndex((e) => e.id === b.era) - 1]!.id && x.id !== 'landmark')!.costs[0]!] } : b)),
});

test('every row fits the design data', () => assert.deepEqual(problems(PATHS, DATA), []));
test('6 crossroads, 12 ways, 6 new resources, and each kind has 4 ways', () => {
  assert.deepEqual([PATHS.crossroads.length, PATHS.ways.length, PATHS.resources.length], [6, 12, 6]);
  for (const k of PATHS.kinds) assert.equal(PATHS.ways.filter((w) => w.kind === k.id).length, 4);
});
test('every way can be reached without trade, on one continent too, and without its land', () => {
  for (const overseas of [true, false]) { const { known } = everythingReachable(withWays(overseas)); for (const w of PATHS.ways) assert.ok(known.has(w.id), w.id); }
});
test('no choice blocks anything: no technology needs a way', () => {
  const ways = new Set(PATHS.ways.map((w) => w.id));
  for (const t of DATA.technologies) assert.ok(!t.requires.some((r) => ways.has(r)));
  assert.equal(everythingReachable(withWays(true)).known.size, 76 + 12);
});
test('64 different nations, and what their paths cost', (t) => {
  const nations = all(); assert.equal(new Set(nations.map((n) => JSON.stringify(n))).size, 64);
  const list = nations.map(spent).sort((a, b) => a - b); t.diagnostic(`research from ${list[0]} to ${list.at(-1)}, without kin 3040`);
  assert.ok(list[0]! >= 3040 / 2 && list.at(-1)! <= 3040);
});
test('kin makes the next way cheaper, by a half at most', () => {
  const sea: Choice = { bronze: 'horse_riders', iron: 'sea_traders' };
  assert.equal(cost(PATHS, {}, 'sea_traders', 160000), 160000);
  assert.equal(cost(PATHS, { bronze: 'horse_riders' }, 'sea_traders', 160000), 120000);
  assert.equal(cost(PATHS, sea, 'merchant_companies', 500000), 250000);
  assert.equal(cost(PATHS, { ...sea, renaissance: 'merchant_companies' }, 'railway_nation', 800000), 400000);
  assert.equal(kin(PATHS, sea, 'court_of_arts').length, 0);
});
test('a people follows one way, and can change after ten years for three times the price', () => {
  const c = take(PATHS, {}, 'horse_riders');
  assert.equal(cost(PATHS, c, 'river_builders', 80000), 240000);
  assert.ok(!mayTake(PATHS, c, 'river_builders', 9)); assert.ok(mayTake(PATHS, c, 'river_builders', 10)); assert.ok(!mayTake(PATHS, c, 'horse_riders', 99));
  assert.deepEqual(take(PATHS, c, 'river_builders'), { bronze: 'river_builders' });
});
test('the right land makes a way half again as strong, in whole numbers', () => {
  for (const w of PATHS.ways) { assert.equal(strength(PATHS, w.id, new Set()), w.amount); assert.equal(strength(PATHS, w.id, new Set([w.land])) * 2, w.amount * 3); }
});
test('it can grow: a third way, a new resource and a new crossroad are only new rows', () => {
  const more: Paths = { ...PATHS,
    crossroads: [{ era: 'stone', asks: 'Where do you spend the winter?' }, ...PATHS.crossroads],
    ways: [...PATHS.ways, { ...PATHS.ways[0]!, id: 'hill_miners', name: 'Hill miners', kind: 'mind', requires: 'bronze_working', land: 'gems' }, { ...PATHS.ways[0]!, id: 'cave', era: 'stone', requires: 'fire_keeping' }, { ...PATHS.ways[0]!, id: 'coast', era: 'stone', kind: 'mind', requires: 'fishing_nets' }],
    resources: [...PATHS.resources, { id: 'gems', name: 'Gems', found: 'Mountains' }] };
  assert.deepEqual(problems(more, DATA), []); assert.equal(all(more).length, 2 * 3 * 32);
  assert.equal(cost(more, take(more, {}, 'cave'), 'horse_riders', 80000), 60000);
});
test('a mistake in a row is found', () => {
  const bad = (change: object) => problems({ ...PATHS, ways: [{ ...PATHS.ways[0]!, ...change }, ...PATHS.ways.slice(1)] }, DATA);
  for (const change of [{ id: 'river_builders' }, { requires: 'nothing' }, { requires: 'printing' }, { needs: 'nothing' }, { land: 'nothing' }, { kind: 'nothing' }, { kind: 'roots' }, { effectType: 'nothing' }, { era: 'stone' }, { amount: 0 }]) assert.ok(bad(change).length, JSON.stringify(change));
});
