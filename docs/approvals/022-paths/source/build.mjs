// Adds the paths to the tech tree: node docs/approvals/022-paths/source/build.mjs. All content comes from docs/design/paths.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('paths.ts', import.meta.url))], bundle: true, format: 'iife', globalName: 'rules', target: 'es2022', write: false, charset: 'utf8' });
const rules = `(() => { ${outputFiles[0].text.replace('"use strict";', '')} return rules; })()`;
const paths = JSON.parse(read('../../../design/paths.json')), game = JSON.parse(read('../../../../game/packages/data/game_data.json'));
let page = read('../../../design/tech_tree_graph.html');
/** Every change to the tree is one of these, and each has to be found exactly once. */
const change = (from, to) => {
  if (page.split(from).length !== 2) throw new Error(`Found ${page.split(from).length - 1} times: ${from}`);
  page = page.replace(from, () => to);
};
// The tree has short names of its own, so a way finds its technology by the full name.
const line = page.split('\n').find((l) => l.startsWith('const D = ')), tree = JSON.parse(line.slice(10, -1));
const short = (id) => Object.keys(tree.tech).find((k) => tree.tech[k].n === game.technologies.find((t) => t.id === id).name);
const eraOf = (id) => game.eras.findIndex((e) => e.id === id);
for (const w of paths.ways) tree.tech[w.id] = { n: w.name, e: eraOf(w.era), b: 'Paths', p: [short(w.requires)], nd: [], f: '', s: 0, c: 0, q: game.eras[eraOf(w.era)].neededGoodQty };
tree.base = game.eras.map((e) => e.researchCost);
change(line, `const D = ${JSON.stringify(tree)};\nconst pathRules = ${rules};`);
change("'Craft', 'Society'];", "'Craft', 'Society', 'Paths'];");
change('const maxD = ', `// the ways of one crossroad stand together
pathRules.PATHS.crossroads.forEach(c => { const ways = pathRules.PATHS.ways.filter(w => w.era === c.era).map(w => w.id), d = Math.max(...ways.map(depth)); ways.forEach(w => depthMemo[w] = d); });
const maxD = `);
change('const n = IDS.filter(id => T[id].e === e).length;', "const n = IDS.filter(id => T[id].e === e && T[id].b !== 'Paths').length;");
change('// edges\n', `pathRules.PATHS.crossroads.forEach(c => { const e = ERAS.findIndex(n => n.toLowerCase() === c.era), first = pathRules.PATHS.ways.find(w => w.era === c.era); el('text', { x: pos[first.id].x + NW, y: laneY[3] - 14, 'text-anchor': 'end', class: 'asks' }, bands).textContent = c.asks; });\n// edges\n`);
change("const nodeG = document.getElementById('nodes'), nodeEls = {};", "const nodeG = document.getElementById('nodes'), nodeEls = {};\nel('path', { id: 'road' }, document.getElementById('edges'));");
change('// selection\nconst closure', `${read('choose.js')}\n// selection\nconst closure`);
change("  const t = T[id], gs = goodsBy(id);\n", "  const t = T[id], gs = goodsBy(id);\n  if (t.b === 'Paths') { document.getElementById('panel').innerHTML = wayPanel(id); document.getElementById('panel').scrollTop = 0; if (center) centerOn(id); return; }\n");
change("document.getElementById('panel').innerHTML = HINT;", "document.getElementById('panel').innerHTML = nationPanel();");
change('ty = r.height / 2 - (pos[id].y + NH / 2) * k; apply(); }', 'ty = r.height / 2 - (pos[id].y + NH / 2) * k; if (H * k > r.height) ty = Math.min(0, Math.max(r.height - H * k, ty)); else ty = (r.height - H * k) / 2; apply(); }');
change('const initial = () => { if (!touched) showEra(4); else apply(); };\nclear();', 'const initial = () => { if (!touched) showEra(1); else apply(); };\ndrawNation(); clear();');
change('<div class="map"><div id="stage">', '<div class="map"><div id="nation"></div><div id="stage">');
change('</style></head>', `:root { --way: light-dark(#0f6e56, #5fd3ac); color-scheme: light dark; } :root[data-theme=light] { color-scheme: light; }\n${read('choose.css')}</style></head>`);
change('<title>ALIVE Tech Tree</title>', '<title>ALIVE paths for nations</title>');
change('<h1>ALIVE tech tree</h1>', '<h1>Paths for nations</h1>');
change('The technology tree of the ALIVE browser game: all seven eras', 'The technology tree of the ALIVE browser game with crossroads where you pick the path of your nation: all seven eras');
change('`${IDS.length} technologies · ${Object.keys(D.goods).length} goods · ${Object.keys(D.raw || {}).length} raw resources · draft values`', '`${IDS.length - PATHS.ways.length} technologies · ${PATHS.crossroads.length} crossroads · ${PATHS.ways.length} ways · proposed`');
change('Society</span>\n', 'Society</span>\n        <span><i style="background:var(--surface);border-color:var(--way)"></i>Ways</span>\n');
writeFileSync(new URL('../play.html', import.meta.url), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
