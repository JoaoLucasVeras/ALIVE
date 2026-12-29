// How much work each kind of tool really saves, from the design data: node docs/approvals/046-gathering-and-tools/source/savings.mjs
// A tool costs the days to gather everything in it and to make it. A worker needs a new one every lifetime.
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../../../../game/packages/data/game_data.json', import.meta.url), 'utf8'));
const by = (table, key = 'id') => new Map(data[table].map((row) => [row[key], row]));
const resources = by('resources'), recipes = by('recipes', 'makes'), technologies = by('technologies'), eras = by('eras');
/** Days of one worker by hand, for one of a good. */
const work = (good) => {
  const raw = resources.get(good); if (raw) return 1 / raw.perWorkerPerDay;
  const { ways, technology, qty } = recipes.get(good), { batchDays } = eras.get(technologies.get(technology).era);
  const cheapest = Math.min(...ways.filter(({ inputs }) => inputs.length).map(({ inputs }) => inputs.reduce((sum, { goods, qty: n }) => sum + n * Math.min(...goods.map(work)), 0)));
  return (batchDays + cheapest) / qty;
};
for (const { id, good, workMultiplier, lifetimeDays } of data.tools.slice(1, 6)) {
  const cost = work(good), real = workMultiplier - cost / lifetimeDays;
  console.log(id.padEnd(10), `x${workMultiplier}`, `costs ${cost.toFixed(1)} days`, `${((100 * cost) / lifetimeDays / workMultiplier).toFixed(0)}% of all work goes into tools`, `real gain ${((real - 1) * 100).toFixed(0)}%`);
}
const flint = work('flint_tools');
console.log('two at a time', `${((0.25 - flint / 2 / 30) * 100).toFixed(0)}% (one stone and one wood for both)`, '| x1.5', `${((0.5 - flint / 30) * 100).toFixed(0)}%`, '| lasts 60 days', `${((0.25 - flint / 60) * 100).toFixed(0)}%`);
