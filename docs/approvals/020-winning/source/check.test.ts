import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MAP } from '../../018-people-stages/source/here.ts';
import * as stages from '../../018-people-stages/source/model.ts';
import { begin, conquers, type Goals, goalsOf, LAST, LENGTHS, lengthOf, mayWin, nextDay, type People, type Race, RULES, SIZES, step, turn, votesFor, WAYS } from './rules.ts';

const BASE = [30, 80, 160, 300, 500, 800, 1200], base = (era: number): number => BASE[Math.min(era, 6)]!;
const who = (id: number, more: Partial<People> = {}): People => ({ id, player: id === 0, people: 500, fed: true, era: 0, trust: {}, ...more });
const run = (g: Goals, days: number, peoples: (day: number) => People[], race: Race = begin()): Race => {
  for (let k = 0; k < days && !race.winner; k++) race = nextDay(g, race, peoples(race.day + 1), base);
  return race;
};
const only = (way: string, g = goalsOf('medium')): Goals => ({ ...g, on: { prosperity: way === 'prosperity', knowledge: way === 'knowledge', influence: way === 'influence', conquest: way === 'conquest' } });

test('every length has all four ways on, and is known again by its numbers', () => {
  for (const k of ['short', 'medium', 'long'] as const) { assert.equal(lengthOf(goalsOf(k)), k); assert.ok(WAYS.every((w) => goalsOf(k).on[w])); }
  assert.equal(lengthOf(step(goalsOf('medium'), 'people', 1)), undefined);
});
test('ways turn off in any mix, but the last one stays on', () => {
  let mixes = 0;
  for (let bits = 0; bits < 16; bits++) {
    let g = goalsOf('short'); WAYS.forEach((w, i) => { if (!(bits & (1 << i))) g = turn(g, w); });
    assert.ok(WAYS.some((w) => g.on[w])); if (bits) assert.ok(WAYS.every((w, i) => g.on[w] === !!(bits & (1 << i)))); mixes++;
  }
  assert.equal(mixes, 16);
});
test('goals stop at the ends of their steps', () => {
  let g = goalsOf('long'); for (let i = 0; i < 20; i++) { g = step(g, 'people', 1); g = step(g, 'era', 1); g = step(g, 'votes', 1); }
  assert.deepEqual([g.people, g.era, g.votes], [10000, LAST, 75]);
  for (let i = 0; i < 20; i++) { g = step(g, 'people', -1); g = step(g, 'era', -1); g = step(g, 'votes', -1); }
  assert.deepEqual([g.people, g.era, g.votes], [300, 1, 50]);
});
test('Prosperity: large and well fed for a whole year wins on day 60', () => {
  const r = run(only('prosperity'), 200, () => [who(0, { people: 1500 }), who(1)]);
  assert.deepEqual(r.winner, { id: 0, way: 'prosperity', day: 60 });
  assert.equal(run(only('prosperity'), 200, () => [who(0, { people: 1499 }), who(1)]).winner, undefined);
  assert.equal(run(only('prosperity'), 200, () => [who(0, { people: 1500, fed: false }), who(1)]).winner, undefined);
});
test('Prosperity: five short days only pause the year, six start it again', () => {
  const dip = (n: number) => run(only('prosperity'), 300, (d) => [who(0, { people: 1500, fed: d < 30 || d >= 30 + n }), who(1)]).winner?.day;
  assert.equal(dip(5), 65); assert.equal(dip(6), 95);
});
test('Knowledge: takes the research and at least a year, and is lost with its place', () => {
  const at = (research: number) => run(only('knowledge'), 900, () => [who(0, { project: { era: 3, research } }), who(1)]).winner?.day;
  assert.equal(at(50), 60); assert.equal(at(5), 180);
  const lost = run(only('knowledge'), 900, (d) => [who(0, d === 50 ? {} : { project: { era: 3, research: 50 } }), who(1)]);
  assert.equal(lost.winner?.day, 110);
  assert.equal(run(only('knowledge'), 300, () => [who(0, { project: { era: 2, research: 50 } }), who(1)]).winner, undefined, 'an earlier project does not count');
});
test('Influence: votes weigh by people, allies and loyal peoples follow, others abstain', () => {
  const all = [who(0), who(1, { trust: { 0: 80, 2: 90 } }), who(2), who(3, { lord: 0, people: 200 }), who(4, { trust: { 0: 69 } })];
  assert.deepEqual(votesFor(all, [0]), { 0: 1200 });
  assert.deepEqual(votesFor(all, [0, 2]), { 0: 700, 2: 1000 }, 'an ally votes for the one it trusts most');
  assert.deepEqual(votesFor([who(0, { vote: 1 }), who(1)], [1]), { 1: 1000 }, 'a player votes as they choose');
  assert.deepEqual(votesFor([who(0, { trust: { 1: 100 } }), who(1)], [1]), { 1: 500 }, 'and never by itself');
});
test('Influence: the council starts with the Iron era, and a candidate is known a year before', () => {
  const g = only('influence'), side = (d: number, from: number) => [who(0, { era: d >= 100 ? 2 : 1, stands: d >= from }), who(1, { trust: { 0: 80 } })];
  assert.equal(run(g, 900, (d) => side(d, 1)).winner?.day, 160);
  assert.equal(run(g, 900, (d) => side(d, 100)).winner?.day, 160);
  assert.equal(run(g, 900, (d) => side(d, 101)).winner?.day, 460, 'too late for this council, so the next one');
});
test('Conquest: gone or loyal counts, an ally does not, and loyalty has to last a year', () => {
  assert.ok(conquers([who(0), who(1, { lord: 0 })], 0)); assert.ok(!conquers([who(0), who(1, { trust: { 0: 100 } })], 0)); assert.ok(!conquers([who(0), who(1), who(2, { lord: 1 })], 0));
  assert.equal(run(only('conquest'), 200, () => [who(0), who(1, { lord: 0 })]).winner?.day, 60);
  assert.equal(run(only('conquest'), 200, () => [who(0)]).winner?.day, 1);
  assert.equal(run(only('conquest'), 200, (d) => [who(0), who(1, d === 40 ? {} : { lord: 0 })]).winner?.day, 100);
});
test('rivals win only when the switch is on, and a loyal people never does', () => {
  const rich = () => [who(0), who(1, { people: 3000 })];
  assert.equal(run(goalsOf('medium'), 200, rich).winner?.id, 1);
  assert.equal(run({ ...goalsOf('medium'), rivalsWin: false }, 200, rich).winner, undefined);
  assert.ok(!mayWin(goalsOf('short'), who(0, { lord: 1 })));
});
test('a way that is off never wins', () => {
  const strong = [who(0, { people: 9000, era: 6, stands: true, project: { era: 3, research: 500 } })];
  for (const w of WAYS) assert.equal(run(only(w), 400, () => strong).winner?.way, w);
});
test('no dead end: alone in the world, every way that is on can still be won', () => {
  for (const w of WAYS) assert.ok(run(only(w), 400, () => [who(0, { people: 1500, era: 3, stands: true, project: { era: 3, research: 5 } })]).winner, w);
});
test('two goals on the same day: the larger people wins, then the lower number, and the result never changes', () => {
  const both = (a: number, b: number) => run(only('prosperity'), 99, () => [who(0, { people: a }), who(1, { people: b })]).winner?.id;
  assert.equal(both(1500, 1600), 1); assert.equal(both(1600, 1600), 0);
  let r = run(only('prosperity'), 60, () => [who(0, { people: 1500 })]); const w = r.winner; for (let i = 0; i < 500; i++) r = nextDay(goalsOf('short'), r, [who(1, { people: 9000 })], base);
  assert.equal(r.winner, w); assert.equal(r.day, 560);
});
test('allies needed when all peoples are the same size', (t) => {
  for (const [name, [, rivals]] of Object.entries(SIZES)) {
    const need = (['short', 'medium', 'long'] as const).map((k) => { let n = 0; while ((n + 1) * 100 < (rivals + 1) * LENGTHS[k].votes) n++; return n; });
    assert.ok(need[2]! <= rivals); t.diagnostic(`${name}, ${rivals} rivals: ${need.join(', ')} allies`);
  }
});
test('the fastest each goal can be reached', (t) => {
  // Growth of report 018, no rivals and enough food. Research: 0.05 a person, all technologies of the design data, no goods, teaching or boosts.
  const data = JSON.parse(readFileSync(new URL('../../../../game/packages/data/game_data.json', import.meta.url), 'utf8')) as { eras: { id: string; order: number; researchCost: number }[]; technologies: { era: string; research: number }[] };
  const order = new Map(data.eras.map((e) => [e.id, e.order])), cost = (era: number) => data.technologies.filter((x) => order.get(x.era)! <= era).reduce((n, x) => n + x.research, 0);
  data.eras.forEach((e) => assert.equal(e.researchCost, base(e.order)));
  const knows: Record<number, number> = {}; let research = 0;
  let g = stages.start(3); const day: Record<number, number> = {};
  for (let d = 1; d < 60 * 40; d++) {
    if (stages.canStep(MAP, g)) g = stages.takeStep(MAP, g, stages.WAYS[(g.stage + 1) as stages.Stage]?.[0]);
    g = stages.nextDay(MAP, g);
    research += stages.total(g) * 0.05; for (const era of [2, 3, 4, 5, 6]) if (research >= cost(era)) knows[era] ??= d;
    for (const k of ['short', 'medium', 'long'] as const) if (stages.total(g) >= LENGTHS[k].people) day[LENGTHS[k].people] ??= d;
  }
  const years = [600, 1500, 4000].map((p) => ((day[p]! + RULES.year) / 60).toFixed(1));
  t.diagnostic(`Prosperity won in year ${years.join(', ')}`);
  t.diagnostic(`Knowledge won in year ${[2, 3, 4, 5, 6].map((e) => `${data.eras[e]!.id} ${((knows[e]! + RULES.year) / 60).toFixed(1)}`).join(', ')}`);
  assert.ok(day[600]! < day[1500]! && day[1500]! < day[4000]!);
});
