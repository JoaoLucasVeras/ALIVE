// Puts the setup screens in front of mockup 0.1's own opening: node docs/approvals/020-winning/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from '../../../../game/node_modules/esbuild/lib/main.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('rules.ts', import.meta.url))], bundle: true, format: 'iife', globalName: 'rules', target: 'es2022', write: false, charset: 'utf8' });
const rules = `(() => { ${outputFiles[0].text.replace('"use strict";', '')} return rules; })()`;
let page = read('../../../mockups/ALIVE-mockup-0.1.html');
/** Every change to the approved page is one of these, and each has to be found exactly once. */
const change = (from, to) => {
  if (page.split(from).length !== 2) throw new Error(`Found ${page.split(from).length - 1} times: ${from}`);
  page = page.replace(from, () => to);
};
change('<title>ALIVE 0.1</title>', '<title>ALIVE 0.4: setting up a game</title>');
change('</style>\n\n<div class="game">', `${read('setup.css')}</style>\n\n<div class="game">`);
change("side = opening.line === 'life' || opening.line === 'goals'", "side = ['life', 'goals', 'world', 'wins'].includes(opening.line)");
// While the game is set up, the ten people wait in the snow where the story begins.
change('walked = 1; camp = calm.matches ? 1 : Math.min(1, camp + dt * 0.6); stepLife(dt);', 'if (waiting()) { walked = 0.1; camp = 0; } else { walked = 1; camp = calm.matches ? 1 : Math.min(1, camp + dt * 0.6); stepLife(dt); }');
change('walking = walked < 1 && !opening.paused', 'walking = walked < 1 && !waiting() && !opening.paused');
change('// phone toggles', `${read('setup.js').replace('/*rules*/null', () => rules)}\n// phone toggles`);
change("if (location.hash !== '#mid') openStory();", "if (location.hash === '#story') openStory(); else if (location.hash !== '#mid') openSetup();");
writeFileSync(new URL('../play.html', import.meta.url), page);
console.log(`play.html ${Math.round(page.length / 1024)} KB`);
