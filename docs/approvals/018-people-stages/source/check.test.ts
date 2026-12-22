import assert from 'node:assert/strict';
import { test } from 'node:test';
import { steps } from '../../011-larger-world/source/land.ts';
import { LAND, MAP, OURS } from './here.ts';
import { canChange, canStep, changeWay, countOf, floorOf, folkOf, holds, loose, loseWar, meets, nextDay, type People, RULES, seatsOf, type Stage, start, takeStep, total, type Way, WAYS, wayOf } from './model.ts';

const FIRST: Record<number, Way | undefined> = { 1: undefined, 2: 'gift', 3: 'council', 4: 'governors' };
const grow = (g: People, stage: number, ways = FIRST, most = 6000): People => {
  while (g.stage < stage && g.day < most) { if (canStep(MAP, g)) g = takeStep(MAP, g, ways[g.stage + 1]); g = nextDay(MAP, g); }
  return g;
};
const run = (g: People, days: number, famine = false): People => { for (let k = 0; k < days; k++) g = nextDay(MAP, g, famine); return g; };

test('every stage holds at least the places the next one needs', () => {
  for (let s = 0; s < 4; s++) assert.ok(RULES.holds[s]! >= RULES.needs[s + 1]!.places);
});
test('a people grows from band to empire one stage at a time, whichever ways it rules', (t) => {
  for (const a of WAYS[2]!) for (const b of WAYS[3]!) for (const c of WAYS[4]!) {
    let g = start(); const years: number[] = [];
    for (let s = 1; s <= 4; s++) { g = grow(g, s, { 1: undefined, 2: a, 3: b, 4: c }); assert.equal(g.stage, s); years.push(Math.floor(g.day / 60) + 1); }
    t.diagnostic(`${a} ${b} ${c}: years ${years.join(', ')}; ${total(g)} people, ${g.places.length} places, holds ${holds(MAP, g)}`);
  }
});
test('nothing changes until the player decides, and a step takes one season', () => {
  let g = start(); while (!canStep(MAP, g)) g = nextDay(MAP, g);
  assert.equal(run(g, 200).stage, 0);
  g = takeStep(MAP, g); assert.equal(run(g, 14).stage, 0); assert.equal(run(g, 15).stage, 1);
});
test('from chiefdom on a way to rule must be picked, and only one that belongs to the stage', () => {
  let g = grow(start(), 1); while (!canStep(MAP, g)) g = nextDay(MAP, g);
  assert.equal(takeStep(MAP, g).step, undefined);
  assert.equal(takeStep(MAP, g, 'crown').step, undefined);
  assert.ok(takeStep(MAP, g, 'war').step);
});
test('a way to rule can change once a year', () => {
  let g = grow(start(), 2); assert.equal(changeWay(g, 'war'), g);
  g = run(g, 60); assert.ok(canChange(g)); g = changeWay(g, 'war');
  assert.equal(wayOf(g), 'war'); assert.ok(!canChange(g));
});
test('places past the limit are the furthest ones, and grow half as fast', () => {
  let g = start(); while (g.places.length < 4 && g.day < 3000) g = nextDay(MAP, g);
  const far = loose(MAP, g); assert.equal(far.size, 2);
  const kept = g.places.filter((p) => !far.has(p.site)).map((p) => MAP.sites[p.site]!.away);
  for (const s of far) assert.ok(MAP.sites[s]!.away >= Math.max(...kept));
  const p = g.places.find((q) => far.has(q.site) && folkOf(q) <= 100)!, after = nextDay(MAP, g).places.find((q) => q.site === p.site)!;
  assert.equal(after.folk - p.folk, Math.floor((p.folk * 25) / 10000));
});
test('too small for a year: one stage lost, not more; its earlier way to rule comes back', () => {
  const g = loseWar(MAP, loseWar(MAP, loseWar(MAP, grow(start(), 4))));
  assert.equal(run(g, 59).stage, 4);
  const down = run(g, 60); assert.equal(down.stage, 3); assert.equal(wayOf(down), 'council');
});
test('small losses do nothing', () => {
  const g = grow(start(), 3); const less = { ...g, places: g.places.slice(0, -1) };
  assert.ok(meets(countOf(MAP, less), floorOf(RULES.needs[3]!)));
  assert.equal(run(less, 120).stage, 3);
});
test('recovering inside the year stops the clock, and a lost stage can be won again', () => {
  const g = grow(start(), 2); const hurt = { ...g, places: g.places.map((p) => ({ ...p, folk: Math.floor(p.folk * 0.5) })) };
  const later = run(hurt, 10); assert.ok(later.low > 0);
  const back = run(hurt, 60); assert.equal(back.low, 0); assert.equal(back.stage, 2);
  const fallen = run(loseWar(MAP, loseWar(MAP, loseWar(MAP, grow(start(), 4)))), 60);
  assert.equal(fallen.stage, 3); assert.equal(grow(fallen, 4).stage, 4);
});
test('a year of famine, at each stage', (t) => {
  for (const s of [1, 2, 3, 4] as Stage[]) {
    const at = grow(start(), s), later = run(at, 180);
    const end = (g: People): string => { let low = 0, least = 9; g = run(g, 60, true); low = total(g); for (let k = 0; k < 200; k++) { g = nextDay(MAP, g); least = Math.min(least, g.stage); } return `${low} left, lowest stage ${least}`; };
    t.diagnostic(`stage ${s}: at once from ${total(at)}: ${end(at)}; three years later from ${total(later)}: ${end(later)}`);
  }
});
test('Stone era knowledge stops at a tribe; Bronze reaches an empire without any city', () => {
  assert.equal(grow(start(1), 4).stage, 1);
  const g = grow(start(2), 4); assert.equal(g.stage, 4); assert.ok(g.places.every((p) => p.tier < 3));
});
test('seats of provinces are large towns, at least 6 regions apart', () => {
  const seats = seatsOf(MAP, grow(start(), 4)); assert.ok(seats.length >= 3);
  for (const a of seats) for (const b of seats) if (a !== b) assert.ok(MAP.apart(a, b) >= 6);
});
test('the same start gives the same people, in whole numbers', () => {
  const a = grow(start(), 4), b = grow(start(), 4); assert.deepEqual(a, b);
  assert.ok(a.places.every((p) => Number.isInteger(p.folk)));
});
test('a small world has room for an empire', (t) => {
  for (const share of [266, 200]) {
    const near = LAND.map((h) => [steps(h, OURS[0]!.cell), h.i, h] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, share);
    const put = [OURS[0]!.cell]; for (const [, , h] of near) if (h.t !== 'mountain' && put.every((o) => steps(o, h) >= 4)) put.push(h);
    t.diagnostic(`${share} land regions: ${put.length} places at most when packed simply`);
    if (share === 266) assert.ok(put.length >= 12);
  }
});
