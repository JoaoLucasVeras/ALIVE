// Plays the two short games of tools/replays through the game's own GameHost and saves their recordings.
// Made once. After a change of the rules use `npm run replay -- --update` instead. In game/:
// node --experimental-strip-types ../docs/approvals/050-replays/source/record.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { loadGameData } from '../../../../game/packages/data/src/index.ts';
import type { WorldSettings } from '../../../../game/packages/sim/src/index.ts';
import type { ScreenCommand } from '../../../../game/apps/client/src/session/messages.ts';
import { TestClock, testThread } from '../../../../game/apps/client/src/session/test-thread.ts';
import { WorkerSession } from '../../../../game/apps/client/src/session/worker-session.ts';

const root = new URL('../../../../game/', import.meta.url);
const data = loadGameData(JSON.parse(readFileSync(new URL('packages/data/game_data.json', root), 'utf8')));

async function record(name: string, settings: WorldSettings, turns: [number, ...ScreenCommand[]][]): Promise<void> {
  const clock = new TestClock(), session = await WorkerSession.start(settings, { thread: testThread({ data, clock }) });
  for (const [ticks, ...commands] of turns) { clock.pass(ticks * 100); for (const one of commands) session.send(one); }
  const file = await session.recording();
  writeFileSync(new URL(`tools/replays/${name}.alive-recording`, root), file); console.log(name, session.getState().tick, 'ticks', file.length, 'bytes');
}
// A game as it starts today: the usual world, one people, choices from the opening story.
await record('one-people', { seed: 480_048, size: 'medium', shape: 'continent', civilisations: 1, openings: [{ name: 'Ashvale', focus: { exploration: 'high', trade: 'low' }, wayOfLife: { food: 0, land: 2 } }] }, [
  [0, { type: 'SetFocus', area: 'technology', level: 'high' }],
  [137, { type: 'SetFocus', area: 'culture', level: 'high' }, { type: 'SetFocus', area: 'exploration', level: 'normal' }, { type: 'SetFocus', area: 'culture', level: 'high' }],
  [263, { type: 'SetWayOfLife', area: 'work', choice: 2 }], [400, { type: 'SetWayOfLife', area: 'work', choice: 0 }, { type: 'SetWayOfLife', area: 'newcomers', choice: 2 }], [400],
]);
// Islands with rivals, the test system's commands, and an end in the middle of a day, right after a command.
await record('three-peoples', { seed: 7, size: 'small', shape: 'islands', civilisations: 3, openings: [{ name: '文明' }, { focus: { expansion: 'high', diplomacy: 'high' } }] }, [
  [11, { type: 'Dummy', slot: 2, amount: 12_500 } as ScreenCommand], [500, { type: 'SetFocus', area: 'expansion', level: 'high' }, { type: 'Dummy', slot: 9, amount: 1000 } as ScreenCommand],
  [606, { type: 'Dummy', slot: 0, amount: -7250 } as ScreenCommand, { type: 'SetWayOfLife', area: 'neighbours', choice: 1 }], [700, { type: 'SetFocus', area: 'trade', level: 'low' }],
]);
