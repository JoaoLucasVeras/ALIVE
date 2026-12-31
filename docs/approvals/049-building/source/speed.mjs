// Times the new rule on far more places than a real game has: node docs/approvals/049-building/source/speed.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts';
  import { createSettlement, createWorld, fx, openStore, planBuilding, putIn, SYSTEMS } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))), world = createWorld({ seed: 3, civilisations: 7, size: 'large' }, data);
  for (const people of world.civilisations) people.technologies = data.technologies.map(({ id }) => id);
  for (let i = 0; i < 570; i++) { const home = { ...createSettlement(i, i % 7, i * 5), people: fx(500), jobs: [{ kind: 'build', workers: 25 }] }; world.settlements.push(home); openStore(world, home); }
  const run = SYSTEMS.find((s) => s.name === 'construction').run, times = [];
  for (let i = 0; i < 61; i++) { for (const store of world.stores) { store.goods = []; for (const { id } of [...data.resources, ...data.goods]) putIn(store, id, fx(100)); }
    for (const home of world.settlements) { home.sites = []; home.buildings = []; for (const id of ['landmark', 'house', 'storehouse', 'market', 'smithy']) planBuilding(home, id); }
    const from = performance.now(); run(world, data); times.push(performance.now() - from); }
  const first = times.shift(); times.sort((a, b) => a - b); console.log('570 places that begin five buildings each. First day', first.toFixed(1), 'ms, then', times[30].toFixed(1), 'ms (longest ' + times.at(-1).toFixed(1) + ')');`;
console.log(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }).toString().trim());
