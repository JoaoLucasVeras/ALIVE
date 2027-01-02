// Plays one game beside the page, with the code of the tool itself.
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import gameData from '../../../../game/packages/data/game_data.json';
import { step, TICKS_PER_DAY } from '../../../../game/packages/sim/src/index.ts';
import { playGame } from '../../../../game/tools/src/harness/play-game.ts';

const data = loadGameData(gameData);
onmessage = ({ data: { seed, food, days } }) => {
  const openings = Array.from({ length: 5 }, () => (food === 1 ? {} : { focus: {}, wayOfLife: { food } }));
  const game = playGame({ seed, size: 'medium', shape: 'continent', civilisations: 5, openings }, days, data, (world, rules) => {
    if (world.tick % (60 * TICKS_PER_DAY) === 0) postMessage({ year: world.tick / (60 * TICKS_PER_DAY) + 1 });
    step(world, rules);
  });
  postMessage({ game });
};
