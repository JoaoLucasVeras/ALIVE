// Puts both pages into one file each: node docs/approvals/023-knowledge-projects/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const here = new URL('.', import.meta.url), file = (name) => fileURLToPath(new URL(name, here)), read = (name) => readFileSync(new URL(name, here), 'utf8').replaceAll('\r\n', '\n');
/** Every change to approved work is one of these, and each has to be found exactly once. */
const swap = (text, from, to) => { if (text.split(from).length !== 2) throw new Error(`Found ${text.split(from).length - 1} times: ${from}`); return text.replace(from, () => to); };
/** The world of mockup 0.2, as it is. Only the first home gets a great project. */
const project = {
  name: 'project',
  setup({ onLoad }) {
    onLoad({ filter: /011-larger-world[\\/]source[\\/]town\.ts$/ }, ({ path }) => {
      let code = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
      code = swap(code, "      build(great ? 'dome' : 'landmark', middle(1), great ? 1 : 1.25, great ? 34 : 23);", "      if (place.id === 0 && stage === 3) build('project-great_library-0', middle(1), 1, 36);\n      else build(great ? 'dome' : 'landmark', middle(1), great ? 1 : 1.25, great ? 34 : 23);");
      code = swap(code, "    build('smithy', [middle(2)[0] + 22,", "    if (place.id === 0 && !city) build('project-great_library-0', middle(1), 0.9, 34);\n    build('smithy', [middle(2)[0] + 22,");
      return { loader: 'ts', contents: code };
    });
    onLoad({ filter: /011-larger-world[\\/]source[\\/]art\.ts$/ }, ({ path }) => ({ loader: 'ts', contents: swap(readFileSync(path, 'utf8').replaceAll('\r\n', '\n'), "  const sprite = ALL[base];", "  const sprite = ALL[base] ?? PROJECT_ART[base];") + `\nimport { PROJECT_ART } from ${JSON.stringify(file('art.ts'))};\n` }));
  },
};
const { outputFiles } = await build({ entryPoints: [file('main.ts')], bundle: true, format: 'iife', target: 'es2022', minify: true, write: false, charset: 'utf8', plugins: [project], nodePaths: [file('../../../../game/node_modules')] });
const page = read('page.html').replace('/*code*/', () => outputFiles[0].text.replaceAll('</script', '<\\/script'));
writeFileSync(file('../play.html'), page);

// Mockup 0.4 with all six eras as a Knowledge goal, each called by its project's name.
const { projects } = JSON.parse(read('../../../design/projects.json')), game = JSON.parse(read('../../../../game/packages/data/game_data.json'));
const order = (era) => game.eras.findIndex((e) => e.id === era), last = game.eras.length - 1;
let setup = read('../../../archive/mockups/ALIVE-mockup-0.4.html');
setup = swap(setup, '    era: [1, 2, 3, LAST],', `    era: [${projects.map((p) => (order(p.era) === last ? 'LAST' : order(p.era))).join(', ')}],`);
setup = swap(setup, "const ERAS_HERE = { 1: 'Bronze', 2: 'Iron', 3: 'Medieval', [WIN.LAST]: 'Last era' };", `const ERAS_HERE = { ${projects.map((p) => `${order(p.era) === last ? '[WIN.LAST]' : order(p.era)}: '${game.eras[order(p.era)].name}'`).join(', ')} };\nconst PROJECT_HERE = { ${projects.map((p) => `${order(p.era) === last ? '[WIN.LAST]' : order(p.era)}: '${p.name}'`).join(', ')} };`);
setup = swap(setup, "() => goals.era === WIN.LAST ? 'Finish the last era’s great project' : `Finish the ${ERAS_HERE[goals.era]} great project`", "() => `Finish the ${PROJECT_HERE[goals.era]}`");
setup = swap(setup, "long: 'The largest goals, up to the last era'", "long: 'The largest goals, up to the Modern era'");
setup = swap(setup, '<title>ALIVE 0.4: setting up a game</title>', '<title>ALIVE 0.5: setting up a game</title>');
writeFileSync(file('../setup.html'), setup);
console.log(`play.html ${Math.round(page.length / 1024)} KB, setup.html ${Math.round(setup.length / 1024)} KB`);
