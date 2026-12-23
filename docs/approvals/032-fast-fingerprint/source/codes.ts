// The codes of day 3 of every world on the page, made with Node.js: writes codes.json.
import { writeFileSync } from 'node:fs';
import gameData from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import { play, SIZES, start } from './worlds.ts';

const data = loadGameData(gameData);
const codes = Object.fromEntries(
  Object.keys(SIZES).flatMap((size) =>
    (['new', 'late'] as const).map((kind) => [`${size} ${kind}`, play(start(size, kind, data), 3, () => 0).codes.at(-1)]),
  ),
);
writeFileSync(process.argv[2]!, `${JSON.stringify(codes, null, 2)}\n`);
