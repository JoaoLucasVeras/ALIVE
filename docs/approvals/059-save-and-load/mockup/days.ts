// Plays two real games and keeps what the mockup shows of them: node docs/approvals/059-save-and-load/mockup/days.ts
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { GameState } from '../../../../game/apps/client/src/session/session-view.ts';

const game = new URL('../../../../game/', import.meta.url), client = (file: string) => new URL(`apps/client/src/session/${file}.ts`, game).href;
const { loadGameData } = await import(new URL('packages/data/src/index.ts', game).href), { TestClock, testThread } = await import(client('test-thread')), { WorkerSession } = await import(client('worker-session')), { LiveSession } = await import(client('live-session'));
const data = loadGameData(createRequire(import.meta.url)(new URL('packages/data/game_data.json', game).pathname));
const DAY = 2000, out: Record<string, { state: GameState; saveKB: number; saveMs: number; recordingKB: number }> = {};
for (const [name, settings, days] of [['ash', { seed: 7, civilisations: 1, size: 'medium', shape: 'continent' }, [133, 150, 290, 300, 450, 470]], ['fen', { seed: 482913, civilisations: 1, size: 'large', shape: 'continent', openings: [{ name: 'Fenwatch' }] }, [200]]] as const) {
  const clock = new TestClock(), world = await WorkerSession.start(settings, { thread: testThread({ data, clock }) }), session = new LiveSession(world);
  let day = 0;
  for (const until of days) {
    for (; day < until; day++) { clock.pass(DAY); await new Promise((done) => setImmediate(done)); }
    const from = performance.now(), file = await world.save(), saveMs = Math.round(performance.now() - from), recording = await world.recording(), state = session.getState() as GameState;
    out[`${name}${until}`] = { state, saveKB: Math.round(file.length / 1024), saveMs, recordingKB: Math.round(recording.length / 1024) };
    console.log(name, until, state.civ, state.date, state.settlements[0]?.people, out[`${name}${until}`]!.saveKB, 'KB', saveMs, 'ms, recording', recording.length, 'bytes');
  }
  world.close();
}
writeFileSync(new URL('days.json', import.meta.url), `${JSON.stringify(out)}\n`);
