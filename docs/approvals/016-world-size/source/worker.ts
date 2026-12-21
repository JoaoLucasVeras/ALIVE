import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json' with { type: 'json' };
import { compile } from '../../../../game/tools/src/speed/catalogue.ts';
import { measure } from '../../../../game/tools/src/speed/measure.ts';
import { makeTestGame } from '../../../../game/tools/src/speed/test-world.ts';

const data = loadGameData(gameData);
const catalogue = compile(data);
self.onmessage = ({ data: { land, civs } }: MessageEvent<{ land: number; civs: number }>) => {
  const result = measure(makeTestGame(land, civs, data, catalogue), catalogue, () => performance.now());
  self.postMessage({ land, civs, ...result });
};
