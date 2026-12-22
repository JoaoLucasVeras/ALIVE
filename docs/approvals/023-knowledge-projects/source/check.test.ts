import assert from 'node:assert/strict';
import { test } from 'node:test';
import { everythingReachable } from '../../../../game/packages/data/src/everything-reachable.ts';
import { fx } from '../../../../game/packages/data/src/fx.ts';
import type { GameData } from '../../../../game/packages/data/src/types.ts';
import { MAP } from '../../018-people-stages/source/here.ts';
import * as stages from '../../018-people-stages/source/model.ts';
import { begin, goalsOf, LAST, nextDay as raceDay, type People } from '../../020-winning/source/rules.ts';
import { DATA, STUCK } from '../../021-seven-eras/source/eras.ts';
import { isDone, mayBegin, nextDay, partsOf, problems, type Project, PROJECTS, type Projects, rewardsOf, shareOf, start, daysLeft, workIn, type Work } from './rules.ts';

const list = PROJECTS.projects, order = (era: string): number => DATA.eras.find((e) => e.id === era)!.order;
const plenty = (id: string, less: Record<string, number> = {}): Record<string, number> => ({ ...Object.fromEntries(partsOf(PROJECTS, id, DATA).map((p) => [p.id, 1e9])), ...less });
/** Works until it is finished, or the days run out. */
const run = (id: string, have: (day: number) => Record<string, number>, days = 2000): Work => { const parts = partsOf(PROJECTS, id, DATA); let w = start(); for (let d = 1; d <= days && !isDone(parts, w); d++) w = nextDay(PROJECTS, parts, w, have(d)).work; return w; };

test('every row fits the design data, one project for each era from Bronze on', () => {
  assert.deepEqual(problems(PROJECTS, DATA), []);
  assert.deepEqual(list.map((p) => p.era), DATA.eras.slice(1).map((e) => e.id));
});
test('prices: three times the base research and the goods of its era', (t) => {
  const prices = list.map((p) => partsOf(PROJECTS, p.id, DATA).map((x) => x.need / 1000));
  assert.deepEqual(prices.map((x) => x[0]), [240, 480, 900, 1500, 2400, 3600]);
  assert.deepEqual(prices.map((x) => x[1]), [60, 90, 120, 150, 180, 240]);
  for (const p of prices) assert.ok(p[1] === p[2] && p[2] === p[3]);
  t.diagnostic(JSON.stringify(prices));
});
test('the design data now has the same price for the World knowledge project', () => {
  const data = DATA.technologies.find((x) => x.id === 'world_knowledge_project')!, [research, ...goods] = partsOf(PROJECTS, 'world_knowledge_project', DATA);
  assert.equal(data.research, research!.need);
  assert.deepEqual(new Map(data.needs.map((n) => [n.good, n.qty])), new Map(goods.map((g) => [g.id, g.need])));
});
test('with everything there, each takes exactly a year, in even whole shares', () => {
  for (const p of list) {
    assert.equal(run(p.id, () => plenty(p.id)).days, 60, p.id);
    for (const part of partsOf(PROJECTS, p.id, DATA)) assert.equal(part.need % PROJECTS.rules.days, 0, `${p.id} ${part.id}`);
  }
});
test('a good that is missing for ten days makes it ten days longer, and the rest goes on', () => {
  for (const p of list) for (const g of p.goods) assert.equal(run(p.id, (d) => plenty(p.id, d > 20 && d <= 30 ? { [g]: 0 } : {})).days, 70);
  const parts = partsOf(PROJECTS, 'great_library', DATA); let w = start();
  for (let d = 0; d < 30; d++) w = nextDay(PROJECTS, parts, w, plenty('great_library', { glass: 0 })).work;
  assert.deepEqual([w.done.books, w.done.glass, daysLeft(PROJECTS, parts, w)], [60000, 0, 60]);
  assert.equal(run('great_library', (d) => plenty('great_library', { [d % 2 ? 'glass' : 'books']: 0 })).days, 120, 'two that take turns');
});
test('too little research makes it slower, and nothing is ever used beyond the share or the need', () => {
  assert.equal(run('great_library', () => plenty('great_library', { research: 7500 })).days, 120);
  for (const p of list) {
    const parts = partsOf(PROJECTS, p.id, DATA), sum: Record<string, number> = {}; let w = start(), seed = 7;
    for (let d = 0; d < 2000 && !isDone(parts, w); d++) {
      const have = Object.fromEntries(parts.map((x) => [x.id, (seed = (seed * 48271) % 2147483647) % 9000]));
      const next = nextDay(PROJECTS, parts, w, have); w = next.work;
      for (const x of parts) { const u = next.used[x.id]!; assert.ok(Number.isInteger(u) && u >= 0 && u <= have[x.id]! && u <= shareOf(PROJECTS, x)); sum[x.id] = (sum[x.id] ?? 0) + u; }
    }
    assert.ok(isDone(parts, w)); for (const x of parts) assert.equal(sum[x.id], x.need);
    assert.deepEqual(nextDay(PROJECTS, parts, w, plenty(p.id)).used, {}, 'finished work uses nothing');
  }
});
test('it agrees with the race of report 020: the project of the goal wins on the same day, another never does', () => {
  for (const p of list) for (const goalEra of [1, 2, 3, 4, 5, 6]) {
    const parts = partsOf(PROJECTS, p.id, DATA), g = { ...goalsOf('medium'), era: goalEra, on: { prosperity: false, knowledge: true, influence: false, conquest: false } };
    let w = start(), race = begin(), finished = 0;
    for (let d = 1; d <= 90 && !race.winner; d++) {
      const { work, used } = nextDay(PROJECTS, parts, w, plenty(p.id)); w = work; if (!finished && isDone(parts, w)) finished = d;
      const who: People = { id: 0, player: true, people: 500, fed: true, era: 6, trust: {}, project: { era: order(p.era), research: used.research ?? 0 } };
      race = raceDay(g, race, [who, { ...who, id: 1, player: false, project: undefined }], (era) => DATA.eras[era]!.researchCost);
    }
    assert.equal(finished, 60); assert.equal(race.winner?.day, goalEra === order(p.era) ? 60 : undefined);
  }
  assert.equal(LAST, 9);
});
test('every project can be reached by a people alone, on one continent too', () => {
  for (const overseas of [true, false]) {
    const world: GameData = { ...DATA,
      technologies: [...DATA.technologies.filter((t) => (overseas || !t.needsRegion) && t.id !== 'world_knowledge_project'), ...list.map((p) => ({ ...DATA.technologies[0]!, id: `project_${p.id}`, era: 'projects', signature: false, requires: p.requires, needs: p.goods.map((good) => ({ good, qty: fx(1) })), needsRegion: null }))],
      buildings: DATA.buildings.map((b) => (STUCK.includes(b.era) ? { ...b, costs: [...b.costs, DATA.buildings.find((x) => x.era === DATA.eras[order(b.era) - 1]!.id && x.id !== 'landmark')!.costs[0]!] } : b)) };
    const { known } = everythingReachable(world); for (const p of list) assert.ok(known.has(`project_${p.id}`), p.id);
  }
});
test('one at a time, once each, and the reward goes with the place', () => {
  const known = new Set(DATA.technologies.map((t) => t.id)), all = list.map((p) => p.id);
  assert.deepEqual(mayBegin(PROJECTS, {}, { known, places: [1] }), all);
  assert.deepEqual(mayBegin(PROJECTS, {}, { known, places: [1], working: 'great_library' }), []);
  assert.deepEqual(mayBegin(PROJECTS, {}, { known: new Set(['writing', 'brickmaking']), places: [1] }), []);
  const standing = { 1: ['great_library', 'great_academy'], 2: ['great_library'], 3: ['house_of_tablets'] };
  assert.deepEqual(rewardsOf(PROJECTS, standing, [1, 2]), ['great_academy', 'great_library'], 'the same one twice counts once');
  assert.deepEqual(rewardsOf(PROJECTS, standing, [2]), ['great_library'], 'after place 1 is lost');
  assert.deepEqual(rewardsOf(PROJECTS, standing, [3, 1]), ['house_of_tablets', 'great_academy', 'great_library'], 'whoever takes it has it');
  assert.deepEqual(mayBegin(PROJECTS, standing, { known, places: [3] }), all.slice(1), 'and lost ones can be built again');
});
test('a mistake in a row is found', () => {
  const bad = (change: Partial<Project>): string[] => problems({ ...PROJECTS, projects: list.map((p, i) => (i === 2 ? { ...p, ...change } : p)) } as Projects, DATA);
  const { reward } = list[2]!;
  for (const change of [{ id: 'great_academy' }, { era: 'iron' }, { era: 'space' }, { requires: ['nothing'] }, { requires: ['carpentry', 'universities', 'printing'] }, { requires: ['universities'] }, { goods: ['books', 'glass'] }, { goods: ['books', 'glass', 'glass'] }, { goods: ['books', 'glass', 'stone'] }, { goods: ['books', 'glass', 'scrolls'] }, { goods: ['glass', 'furniture', 'cheese'] }, { reward: { ...reward, effectType: 'nothing' } }, { reward: { ...reward, amount: 0 } }, { reward: { ...reward, amount: 49 } }]) assert.ok(bad(change).length, JSON.stringify(change));
});
test('the work behind the goods of each project', (t) => {
  for (const p of list) { const days = partsOf(PROJECTS, p.id, DATA).slice(1).reduce((n, x) => n + ((x.need / 1000) * workIn(DATA, x.id)) / 1000, 0); t.diagnostic(`${p.name}: ${Math.round(days)} days of work, ${Math.ceil(days / 60)} workers for a year, ${Math.ceil(days / 60 / 0.6)} people; research share ${shareOf(PROJECTS, partsOf(PROJECTS, p.id, DATA)[0]!) / 1000} a day, ${shareOf(PROJECTS, partsOf(PROJECTS, p.id, DATA)[0]!) / 50} people`); }
});
test('the fastest a Knowledge goal can be reached, the two prices, and what the first project is worth', (t) => {
  // As in report 020: growth of report 018, no rivals, enough food and goods, 0.05 research a person and no boosts.
  const people: number[] = [0]; let g = stages.start(3);
  for (let d = 1; d < 60 * 40; d++) { if (stages.canStep(MAP, g)) g = stages.takeStep(MAP, g, stages.WAYS[(g.stage + 1) as stages.Stage]?.[0]); g = stages.nextDay(MAP, g); people.push(stages.total(g)); }
  const upTo = (era: number): number => DATA.technologies.filter((x) => order(x.era) <= era && x.id !== 'world_knowledge_project').reduce((n, x) => n + x.research, 0);
  const win = (era: number, price = DATA.eras[era]!.researchCost * 3, first = false): number => {
    let research = 0, project = 0, tablets = 0;
    for (let d = 1; d < people.length; d++) {
      let today = people[d]! * 50; if (first && tablets >= 240000) today = Math.floor((today * 110) / 100);
      if (first && tablets < 240000 && research >= upTo(1)) { const x = Math.min(4000, today); tablets += x; today -= x; }
      if (research < upTo(era)) { research += today; continue; }
      project += Math.min(price / 60, today); if (project >= price) return d;
    }
    return 0;
  };
  for (const p of list) t.diagnostic(`${p.name}: year ${(win(order(p.era)) / 60).toFixed(1)}, ${Math.round((win(order(p.era)) * 2) / 60)} minutes; ${win(order(p.era)) - win(order(p.era), undefined, true)} days sooner with a House of Tablets first; ${people[win(order(p.era))]} people`);
  assert.equal(win(6, 3600000), win(6, 1800000), 'the Modern price does not change the fastest win'); t.diagnostic(`Modern at 1,800: day ${win(6, 1800000)}, at 3,600: day ${win(6, 3600000)}`);
  for (let era = 2; era < 7; era++) assert.ok(win(era) > win(era - 1));
});
