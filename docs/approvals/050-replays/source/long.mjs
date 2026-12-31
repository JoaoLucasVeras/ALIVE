// How large the recording of a long game is, and how fast it plays back: node docs/approvals/050-replays/source/long.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = `import { readFileSync } from 'node:fs'; import { loadGameData } from './packages/data/src/index.ts'; import { hashWorld, playRecording, readRecording, replayDifference, writeRecording, startGame } from './packages/sim/src/index.ts';
  const data = loadGameData(JSON.parse(readFileSync('packages/data/game_data.json', 'utf8'))), levels = ['low', 'normal', 'high'];
  for (const [size, civilisations] of [['medium', 1], ['large', 7]]) { const ticks = 12000, commands = Array.from({ length: 200 }, (_, i) => ({ tick: i * 59, command: { type: 'SetFocus', area: i % 2 ? 'trade' : 'culture', level: levels[i % 3], civ: 0 } }));
    let from = performance.now(); const game = playRecording({ settings: { seed: 5, civilisations, size }, commands, ticks, days: [] }, data), took = performance.now() - from, file = writeRecording(game, data);
    const world = startGame(game.settings, data); hashWorld(world); from = performance.now(); hashWorld(world); const print = performance.now() - from;
    console.log(size, civilisations, 'peoples, 10 years, 200 commands:', (file.length / 1024).toFixed(1), 'KB, played in', (took / 1000).toFixed(1), 's. Fingerprint when asked for:', print.toFixed(0), 'ms.', replayDifference(readRecording(file, data), playRecording(readRecording(file, data), data)) ?? 'The same again'); }`;
console.log(execFileSync(process.execPath, ['--experimental-strip-types', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e', source], { cwd: fileURLToPath(new URL('../../../../game', import.meta.url)) }).toString().trim());
