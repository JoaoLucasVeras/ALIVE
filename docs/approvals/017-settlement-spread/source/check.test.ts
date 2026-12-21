import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELLS, steps } from '../../011-larger-world/source/land.ts';
import { contestFor, EXAMPLES, type Example, landOf, nextDay, outlook, refusalAt, type Sim, start } from './examples.ts';
import { choices, growth, lived, type Place, RULES, settle, stateOf, wanted } from './model.ts';

const named = (id: string): Example => EXAMPLES.find((e) => e.id === id)!;
const run = (sim: Sim, days: number, famine = false): Sim => { for (let k = 0; k < days; k++) sim = nextDay(sim, famine); return sim; };
const until = (sim: Sim, people: number): Sim => { while (sim.place.people < people && sim.day < 5000) sim = nextDay(sim); return sim; };
const touching = (span: number[]): boolean => span.every((id, k) => k === 0 || CELLS[id]!.nb.some((n) => span.slice(0, k).includes(n)));
const place = (e: Example, more: Partial<Place>): Place => ({ ...start(e).place, ...more });

test('100 people a region gives every size of the plan: 1, 1 to 2, 2 to 4 and 4 to 7', () => {
  const size = (people: number, tier: number): number => Math.min(RULES.most[tier]!, wanted(people));
  assert.deepEqual([size(10, 0), size(49, 0)], [1, 1]);
  assert.deepEqual([size(50, 1), size(149, 1)], [1, 2]);
  assert.deepEqual([size(150, 2), size(399, 2)], [2, 4]);
  assert.deepEqual([size(400, 3), size(701, 3)], [4, 7]);
});
test('an open valley grows from 1 region to 7, one at a time', () => {
  let sim = start(named('valley'));
  while (sim.place.people < 800) {
    const next = nextDay(sim);
    assert.ok(next.place.span.length - sim.place.span.length <= 1);
    assert.deepEqual(next.place.span.slice(0, sim.place.span.length), sim.place.span);
    assert.ok(next.place.span.length <= RULES.most[next.place.tier]!);
    sim = next;
  }
  assert.equal(sim.place.span.length, 7);
  assert.equal(stateOf(landOf(sim), sim.place), 'largest');
});
test('every place stays in one piece, near its centre, off water, mountains and other people’s land', () => {
  for (const e of EXAMPLES) {
    const { place: p } = until(start(e), 800);
    assert.ok(touching(p.span));
    for (const id of p.span) {
      assert.ok(steps(CELLS[id]!, CELLS[e.centre]!) <= RULES.reach);
      assert.ok(!['water', 'mountain'].includes(CELLS[id]!.t));
      assert.ok(![...e.own, ...e.rival].some((o) => o.span.includes(id)));
    }
  }
});
test('between cliffs it gets stuck at 5 regions, still becomes a city, and grows half as fast', () => {
  const sim = until(start(named('cliffs')), 600);
  assert.deepEqual([sim.place.span.length, sim.place.tier, outlook(sim).state], [5, 3, 'boxedIn']);
  assert.equal(growth(landOf(sim), sim.place), (600 * RULES.growth) / 2);
});
test('beside a rival it never takes land the rival holds or claims too', () => {
  let sim = start(named('border'));
  while (sim.place.people < 800) {
    const old = sim;
    sim = nextDay(sim);
    const added = sim.place.span.slice(old.place.span.length);
    for (const id of added) assert.equal(landOf(old).holder(id), 'ours');
  }
  const near = new Set(sim.place.span.flatMap((id) => CELLS[id]!.nb));
  assert.ok([...near].some((id) => refusalAt(sim, id) === 'contested'));
});
test('an order on striped land waits until it is won, and then the place spreads there', () => {
  let sim = until(start(named('border')), 160);
  const striped = [...new Set(sim.place.span.flatMap((id) => CELLS[id]!.nb))].filter((id) => refusalAt(sim, id) === 'contested').sort((a, b) => a - b)[0]!;
  sim = contestFor(sim, striped, 'claim');
  const asked = run(sim, 14);
  assert.equal(refusalAt(asked, striped), 'contested');
  assert.ok(!asked.place.span.includes(striped));
  const won = run(asked, 1);
  assert.equal(refusalAt(won, striped), undefined);
  assert.ok(until(won, 215).place.span.includes(striped));
});
test('a famine empties the newest regions, but never takes land or a tier, and they fill again', () => {
  const full = until(start(named('valley')), 720);
  const after = run(full, 60, true);
  assert.ok(after.place.people < 450);
  assert.deepEqual([after.place.span, after.place.tier], [full.place.span, full.place.tier]);
  assert.ok(lived(after.place) < after.place.span.length);
  assert.equal(outlook(after).state, 'emptier');
  const back = until(after, 720);
  assert.deepEqual(back.place.span, full.place.span);
  assert.equal(lived(back.place), 7);
});
test('people start to leave only after 5 hungry days', () => {
  const sim = until(start(named('valley')), 200);
  assert.equal(run(sim, 5, true).place.people, sim.place.people);
  assert.ok(run(sim, 7, true).place.people < sim.place.people);
});
test('a full village without a market waits, crowded, and spreads once it is a town', () => {
  const e = named('valley');
  const land = landOf({ example: e, place: place(e, { tier: 1 }) });
  let p = place(e, { people: 230, tier: 1 });
  for (let k = 0; k < 60; k++) p = settle(land, p, () => false);
  assert.deepEqual([p.span.length, p.tier, stateOf(land, p)], [2, 1, 'needsTier']);
  for (let k = 0; k < 10; k++) p = settle(land, p);
  assert.deepEqual([p.span.length, p.tier], [3, 2]);
});
test('an order turns the next step, and only toward land it may use', () => {
  const sim = until(start(named('valley')), 60);
  const free = choices(landOf(sim), sim.place);
  let turned = 0;
  for (const { id } of free) {
    const best = choices(landOf(sim), { ...sim.place, order: id })[0]!;
    assert.ok(steps(CELLS[best.id]!, CELLS[id]!) < steps(CELLS[sim.example.centre]!, CELLS[id]!));
    if (best.id !== free[0]!.id) turned++;
  }
  assert.ok(turned > 0);
});
test('of two equal regions, the one people farm is left alone', () => {
  const e = named('valley');
  const p = place(e, { people: 120, tier: 1 });
  const without = choices(landOf({ example: { ...e, worked: [] }, place: p }), p);
  const best = without[0]!.id;
  const farmed = choices(landOf({ example: { ...e, worked: [best] }, place: p }), p);
  assert.equal(farmed.find((c) => c.id === best)!.points, without[0]!.points - 1);
});
test('the same start gives the same place, in whole numbers', () => {
  for (const e of EXAMPLES) {
    const [a, b] = [run(start(e), 900), run(start(e), 900)];
    assert.deepEqual(a, b);
    for (const n of [a.place.people, a.part, ...a.place.span]) assert.ok(Number.isSafeInteger(n));
  }
});
test('the order in which neighbours are listed never matters', () => {
  const sim = until(start(named('valley')), 300);
  const land = landOf(sim);
  const turned = { ...land, region: (i: number) => { const r = land.region(i); return r && { ...r, next: [...r.next].reverse() }; } };
  assert.deepEqual(choices(turned, sim.place), choices(land, sim.place));
});
