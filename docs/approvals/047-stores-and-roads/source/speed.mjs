// Times the new rules on far more places than a real game has: node docs/approvals/047-stores-and-roads/source/speed.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { isWater } from './packages/mapgen/src/index.ts'; import { neighbourIds } from './packages/hex/src/index.ts';
  import { buildRoad, createSettlement, createWorld, cutRoad, fx, openStore, putIn, SYSTEMS } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))), world = createWorld({ seed: 3, civilisations: 7, size: 'large' }, data);
  const land = world.regions.filter((r) => !isWater(r)), run = (name) => SYSTEMS.find((s) => s.name === name).run(world, data), goods = [...data.resources, ...data.goods];
  for (let i = 0; i < 570; i++) { const home = { ...createSettlement(i, i % 7, land[i * 5].id), people: fx(50), buildings: ['storehouse'] }; world.settlements.push(home); const store = openStore(world, home); for (const { id } of goods) putIn(store, id, fx(100)); }
  for (const r of land) for (const to of neighbourIds(world.size, r.id)) if (to > r.id && to % 3 && !isWater(world.regions[to])) buildRoad(world, r.id, to);
  const time = (act) => { const from = performance.now(); act(); return performance.now() - from; }, stores = [], spoil = [], middle = (l) => l.sort((a, b) => a - b)[l.length >> 1].toFixed(1) + ' ms (longest ' + l.at(-1).toFixed(1) + ')';
  const first = time(() => run('stores')), all = [...world.roads]; for (let i = 0; i < 60; i++) { world.roads = i % 2 ? all : all.filter((_, n) => n % 3); stores.push(time(() => run('stores'))); spoil.push(time(() => run('spoilage'))); }
  console.log(all.length, 'pieces of road, 570 places,', world.stores.length, 'stores. First join', first.toFixed(1), 'ms. A day in which a third of all roads changes', middle(stores), '. Spoiling', middle(spoil));`;
console.log(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }).toString());
