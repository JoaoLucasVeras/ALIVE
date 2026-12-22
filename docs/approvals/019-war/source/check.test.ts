import assert from 'node:assert/strict';
import { test } from 'node:test';
import { begin, type Choice, LAND, NAMES } from './here.ts';
import { accepts, bestTerms, costOf, diesOut, fightersOf, forecast, type Goal, makePeace, nextDay, planOf, playOut, pointsOf, type Push, RULES, strength, total, type War } from './model.ts';

const START: Choice = { sample: 'equal', attacker: 0, goal: 'land', cause: true, push: 1 };
const war = (c: Partial<Choice> = {}): War => begin({ ...START, ...c });
const run = (w: War, days: number, edge?: number): War => { for (let k = 0; k < days; k++) w = nextDay(LAND, w, edge); return w; };
const until = (w: War, stop: (w: War) => boolean, most = 600): War => { while (!stop(w) && !w.end && w.day < most) { w = { ...w, sides: [w.sides[0], { ...w.sides[1], push: planOf(w, 1) }] }; w = nextDay(LAND, w); } return w; };
const held = (w: War, civ: number): number => w.owner.filter((o) => o === civ).length;

test('nobody fights before the season of gathering is over', () => {
  const w = war(), later = run(w, 15);
  assert.equal(later.sides[0].dead + later.sides[1].dead, 0); assert.deepEqual(later.owner, w.owner);
  assert.ok(run(w, 20).sides.some((s) => s.dead > 0));
});
test('strength is people, tools, morale, supplies, ground and walls, multiplied', () => {
  const w = war({ sample: 'stronger', goal: 'place' }), town = w.places.find((p) => p.id === w.aim)!;
  const at = { cell: town.span[0]!, place: town.id, tip: 0, days: 0, storm: false };
  const a = strength(LAND, w, 0, at), d = strength(LAND, w, 1, at);
  assert.equal(a.walls, 100); assert.equal(d.walls, 150);
  assert.equal(a.fighters, Math.floor(total(w, 0) / 10));
  assert.ok(Math.abs(d.total - (d.fighters * d.tools * d.morale * d.supply * d.ground * d.walls) / 1e10) <= 2);
  assert.equal(strength(LAND, w, 1, { ...at, days: 40 }).walls, 130);
  const chief = begin({ ...START, warChief: [true, false] });
  assert.equal(strength(LAND, chief, 0, chief.fight!).chief, 110);
});
test('a harder push sends more people, and the same war is won sooner', () => {
  const of = (push: Push): number => fightersOf(war({ push }), 0);
  assert.ok(of(0) < of(1) && of(1) < of(2));
  const days = ([0, 1, 2] as Push[]).map((push) => playOut(LAND, war({ sample: 'stronger', push })).days);
  assert.ok(days[0]! > days[1]! && days[1]! > days[2]!, days.join());
});
test('a war for land takes that land and no more, and no place', () => {
  const w = war({ push: 2 }), { won, war: end } = playOut(LAND, w);
  assert.ok(won); assert.equal(end.places.filter((p) => p.civ !== p.from).length, 0);
  for (const i of w.wanted) assert.equal(end.owner[i], 0);
  end.owner.forEach((o, i) => { if (o !== w.owner[i]) assert.ok(w.wanted.includes(i)); });
});
test('a town taken brings its people and its land, and is restless for a year', () => {
  const w = war({ sample: 'stronger', goal: 'place' }), taken = until(w, (x) => x.places.find((p) => p.id === x.aim)!.civ === 0), p = taken.places.find((q) => q.id === w.aim)!;
  assert.equal(p.civ, 0); assert.equal(p.restless, RULES.restless); assert.ok(p.folk > 100_000); assert.ok(p.took!.length > p.span.length);
  for (const i of p.took!) assert.equal(taken.owner[i], 0);
  // A restless place sends nobody.
  assert.equal(fightersOf(taken, 0), Math.floor(((total(taken, 0) - Math.floor(p.folk / 1000)) * RULES.share[taken.sides[0].push]!) / 100));
});
test('storming is faster and costs more than shutting a town in', (t) => {
  const at = until(war({ sample: 'stronger', goal: 'place' }), (w) => w.fight?.place !== undefined), go = (storm: boolean): War => until({ ...at, fight: { ...at.fight!, storm } }, (w) => w.places.find((p) => p.id === w.aim)!.civ === 0);
  const slow = go(false), fast = go(true);
  t.diagnostic(`shut in: day ${slow.day}, ${slow.sides[0].dead} lost; stormed: day ${fast.day}, ${fast.sides[0].dead} lost`);
  assert.ok(fast.day < slow.day && fast.sides[0].dead > slow.sides[0].dead);
});
test('a people can lose everything: its last home falls and it is gone', () => {
  for (const c of [{ sample: 'stronger', goal: 'all', push: 1 }] as Partial<Choice>[]) {
    const { won, war: end } = playOut(LAND, war(c)); assert.ok(won); assert.equal(end.end!.by, 'gone');
    assert.equal(end.places.filter((p) => p.civ === 1).length, 0); assert.equal(held(end, 1), 0);
  }
});
test('loyalty leaves that people its places, and needs enough points', () => {
  const { won, war: end } = playOut(LAND, war({ sample: 'stronger', goal: 'loyal' }));
  assert.ok(won); assert.ok(end.places.some((p) => p.civ === 1)); assert.ok(end.end!.terms.loyal);
});
test('nobody can ask for more than it has earned, in any war', () => {
  for (const sample of ['equal', 'stronger'] as const) for (const attacker of [0, 1] as const) for (const goal of ['land', 'place', 'loyal'] as Goal[]) for (const push of [0, 1, 2] as Push[]) {
    let w = war({ sample, attacker, goal, push });
    for (let k = 0; k < 200 && !w.end; k++) {
      w = nextDay(LAND, w);
      if (w.end) break;
      for (const s of [0, 1] as const) {
        assert.ok(costOf(w, s, bestTerms(w, s)) <= pointsOf(w, s));
        const loyal = { keep: true, tribute: false, loyal: true };
        if (costOf(w, s, loyal) > pointsOf(w, s)) assert.equal(accepts(LAND, w, (1 - s) as 0 | 1, loyal), false);
      }
    }
  }
});
test('peace gives back what was not won, and a white peace changes nothing', () => {
  const w = until(war({ sample: 'stronger', goal: 'place' }), (x) => x.places.find((p) => p.id === x.aim)!.civ === 0);
  const back = makePeace(LAND, w, 0, { keep: false, tribute: false, loyal: false });
  assert.deepEqual(back.owner, w.before); assert.ok(back.places.every((p) => p.civ === p.from && !p.restless));
});
test('people get tired, and those attacked at home tire half as fast', () => {
  const w = war(); const a = { ...w, fight: undefined }; const b = run(a, 20);
  assert.equal(1000 - b.sides[0].morale, 2 * (1000 - b.sides[1].morale));
  assert.equal(war({ cause: false }).sides[0].morale, 800);
});
test('a side beaten back is attacked in turn, and first loses what it took', () => {
  const w = until(war({ sample: 'equal', goal: 'all', push: 1 }), (x) => x.ahead === 1);
  assert.equal(w.ahead, 1); if (w.fight) assert.equal(w.owner[w.fight.cell], 0);
});
test('a raid brings food home and moves no border', (t) => {
  const { won, war: end } = playOut(LAND, war({ sample: 'stronger', goal: 'raid' }));
  assert.ok(won && end.loot > 0); assert.deepEqual(end.owner, end.before); t.diagnostic(`${end.loot} food on day ${end.day}`);
});
test('the forecast holds: over 40 seeds each, likely wars are mostly won and unlikely ones mostly lost', (t) => {
  const seen: Record<string, [number, number]> = {};
  for (const sample of ['equal', 'stronger'] as const) for (const attacker of [0, 1] as const) for (const goal of ['raid', 'land', 'place', 'loyal', 'all'] as Goal[]) for (const push of [0, 1, 2] as Push[]) {
    const { word } = forecast(LAND, war({ sample, attacker, goal, push })), s = (seen[word] ??= [0, 0]);
    for (let seed = 1; seed <= 40; seed++) { s[1]++; if (playOut(LAND, war({ sample, attacker, goal, push, seed })).won) s[0]++; }
  }
  const share = (w: string): number => (seen[w] ? seen[w][0] / seen[w][1] : NaN);
  for (const [w, [a, b]] of Object.entries(seen)) t.diagnostic(`${w}: ${a} of ${b} won (${Math.round((a / b) * 100)}%)`);
  assert.ok(share('Very likely') > 0.9); assert.ok(share('Very unlikely') < 0.1);
});
test('without scouts the forecast is wider', () => {
  const w = war({ sample: 'stronger', goal: 'place' }), a = forecast(LAND, w), b = forecast(LAND, w, 0, false);
  assert.ok(b.to - b.from >= a.to - a.from && b.wins <= a.wins);
});
test('luck only tips close fights: 200 seeds of a one-sided war all end the same way', () => {
  for (let seed = 1; seed <= 200; seed++) assert.ok(playOut(LAND, war({ sample: 'stronger', seed })).won);
});
test('every war ends, and no war lasts longer than it should', (t) => {
  let long = 0, all = 0;
  for (const sample of ['equal', 'stronger'] as const) for (const attacker of [0, 1] as const) for (const goal of ['raid', 'land', 'place', 'loyal', 'all'] as Goal[]) for (const push of [0, 1, 2] as Push[]) for (let seed = 1; seed <= 25; seed++) {
    const o = playOut(LAND, war({ sample, attacker, goal, push, seed })); all++; long = Math.max(long, o.days); assert.ok(o.war.end, `${sample} ${attacker} ${goal} ${push} ${seed}`);
  }
  t.diagnostic(`${all} wars, the longest ${long} days`);
});
test('the same start and seed give the same war, in whole numbers', () => {
  const a = playOut(LAND, war({ goal: 'place', push: 2, seed: 7 })), b = playOut(LAND, war({ goal: 'place', push: 2, seed: 7 }));
  assert.deepEqual(a, b);
  for (const s of a.war.sides) assert.ok(Number.isInteger(s.morale) && Number.isInteger(s.dead));
  assert.ok(a.war.places.every((p) => Number.isInteger(p.folk)));
});
test('the worked examples of the design note', (t) => {
  const show = (label: string, c: Partial<Choice>, you: 0 | 1 = 0): void => {
    const w = war(c), f = forecast(LAND, w, you), o = playOut(LAND, w, undefined, you), e = o.war.end!;
    t.diagnostic(`${label}: ${f.word}, ${f.from}-${f.to} days, ${f.dead.join('-')} lost | ${o.won ? 'won' : 'lost'} on day ${o.days}, lost ${o.war.sides[0].dead} and ${o.war.sides[1].dead}, points ${pointsOf(o.war, 0)}/${pointsOf(o.war, 1)}, ${e.by} ${NAMES[e.winner]} ${JSON.stringify(e.terms)}`);
  };
  for (const [k, push] of [['careful', 0], ['steady', 1], ['all-out', 2]] as const) {
    show(`equal, land, ${k}`, { push }); show(`equal, town, ${k}`, { goal: 'place', push }); show(`larger, town, ${k}`, { sample: 'stronger', goal: 'place', push }); show(`larger, everything, ${k}`, { sample: 'stronger', goal: 'all', push });
  }
  const iron = { attacker: 1, tools: ['iron', 'bronze'] } as Partial<Choice>;
  for (const goal of ['land', 'place', 'all'] as Goal[]) for (const you of [0, 1, 2] as Push[]) {
    const w = war({ ...iron, goal, push: goal === 'land' ? 1 : 2 }); w.sides[1].push = you;
    const f = forecast(LAND, w, 1), o = playOut(LAND, w, undefined, 1); t.diagnostic(`iron attack, ${goal}, you ${you}: ${f.word} ${f.from}-${f.to} | ${o.won} day ${o.days} ${o.war.end?.by}`);
  }
});
test('a war that nobody will fight on dies out, even when every offer of peace is refused', () => {
  let longest = 0, count = 0;
  for (const sample of ['equal', 'stronger'] as const) for (const attacker of [0, 1] as const) for (const goal of ['land', 'place', 'loyal', 'all'] as Goal[]) for (const push of [0, 1, 2] as Push[]) {
    let w = war({ sample, attacker, goal, push });
    while (!w.end && !diesOut(w) && w.day < 3000) w = nextDay(LAND, w);
    assert.ok(w.day < 3000, `${sample} ${attacker} ${goal} ${push}`);
    const out = diesOut(w);
    if (out?.terms.keep) { const end = makePeace(LAND, w, out.winner, out.terms, 'tired'); assert.ok(end.end); assert.ok(held(end, end.sides[out.winner].civ) >= held(w, end.sides[out.winner].civ)); }
    longest = Math.max(longest, w.day); count++;
  }
  assert.equal(count, 48); assert.ok(longest > 0);
});
