// Measures save files of every world size: node --experimental-strip-types docs/approvals/031-saved-games/source/sizes.mjs
// Run it inside game/, where the packages are. Each size runs in its own process.
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const at = (path) => new URL(`../../../../game/${path}`, import.meta.url).href;
const SIZES = [['small', 800, 3], ['medium', 1800, 5], ['large', 3250, 7], ['huge', 8000, 16]];
const flags = ['--experimental-strip-types', '--disable-warning=ExperimentalWarning'];

if (process.argv[2]) {
  const { loadGameData } = await import(at('packages/data/src/index.ts'));
  const { default: json } = await import(at('packages/data/game_data.json'), { with: { type: 'json' } });
  const sim = await import(at('packages/sim/src/index.ts'));
  const { compile } = await import(at('tools/src/speed/catalogue.ts'));
  const { makeTestGame, asWorld } = await import(at('tools/src/speed/test-world.ts'));
  const { standIns } = await import(at('tools/src/speed/rules/index.ts'));
  const [name, land, peoples] = SIZES.find(([size]) => size === process.argv[2]);
  const data = loadGameData(json);
  const middle = async (run) => { const times = []; let last; for (let i = 0; i < 9; i++) { const start = performance.now(); last = await run(); times.push(performance.now() - start); } return [times.sort((a, b) => a - b)[4], last]; };
  const measure = async (what, world) => {
    const [save, file] = await middle(() => sim.saveWorld(world, data)), [load, back] = await middle(() => sim.loadWorld(file, data));
    if (sim.hashWorld(back) !== sim.hashWorld(world)) throw new Error(`${name} ${what} came back different`);
    return { size: name, peoples, what, text: sim.serialize(world).length, file: file.length, save: Math.round(save), load: Math.round(load) };
  };
  const fresh = [];
  for (const shape of ['continent', 'continents', 'islands']) fresh.push(await measure(`new, ${shape}`, sim.createWorld({ seed: 6, civilisations: peoples, size: name, shape }, data)));
  // The full late game of the speed test. Its peoples, places and rules are stand-ins.
  const catalogue = compile(data), game = makeTestGame(land, peoples, data, catalogue), systems = standIns(game, catalogue);
  for (let i = 0; i < 60 * 20; i++) sim.step(asWorld(game.world), data, [], systems);
  console.log(JSON.stringify([...fresh, await measure('late game, stand-ins', asWorld(game.world))]));
} else {
  // Two at a time, so they do not slow each other down.
  const one = (size) => new Promise((done, fail) => execFile(process.execPath, [...flags, fileURLToPath(import.meta.url), size], { maxBuffer: 1e8 }, (error, out) => (error ? fail(error) : done(JSON.parse(out)))));
  const rows = [...(await Promise.all([one('small'), one('medium')])), ...(await Promise.all([one('large'), one('huge')]))].flat();
  console.table(rows);
}
