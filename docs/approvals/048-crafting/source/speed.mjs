// Times the new rule on far more places than a real game has: node docs/approvals/048-crafting/source/speed.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = (many) => `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts';
  import { createSettlement, createWorld, fx, openStore, putIn, SYSTEMS } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))), world = createWorld({ seed: 3, civilisations: 7, size: 'large' }, data);
  const goods = [...data.resources, ...data.goods], five = data.recipes.filter((r) => !['industrial', 'modern'].includes(data.technologies.find((t) => t.id === r.technology).era));
  for (const people of world.civilisations) people.technologies = data.technologies.map(({ id }) => id);
  five.splice(${many});
  for (let i = 0; i < 570; i++) { const home = { ...createSettlement(i, i % 7, i * 5), people: fx(500), buildings: ['storehouse', ...five.map((r) => r.building)], jobs: five.map((r) => ({ kind: 'craft', recipe: r.id, workers: 5 })) }; world.settlements.push(home); openStore(world, home); }
  const run = SYSTEMS.find((s) => s.name === 'crafting').run, times = [];
  for (let i = 0; i < 61; i++) { for (const store of world.stores) { store.goods = []; for (const { id } of goods) putIn(store, id, fx(100)); } const from = performance.now(); run(world, data); times.push(performance.now() - from); }
  const first = times.shift(); times.sort((a, b) => a - b); console.log('570 places that make', five.length, 'goods each. First day', first.toFixed(1), 'ms, then', times[30].toFixed(1), 'ms (longest ' + times.at(-1).toFixed(1) + ')');`;
for (const many of [5, 40]) console.log(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source(many)], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }).toString().trim());
