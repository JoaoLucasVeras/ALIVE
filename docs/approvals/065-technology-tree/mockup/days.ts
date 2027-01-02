// Plays three real games and keeps what the mockup shows of them: node docs/approvals/065-technology-tree/mockup/days.ts [look]
// The line of what people want to learn next comes from the game's own rules (ai/learning.ts), not from a copy.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { World } from '../../../../game/packages/sim/src/index.ts';
import type { GameState } from '../../../../game/apps/client/src/session/session-view.ts';
import type { Tried } from './tree-state.ts';

const game = new URL('../../../../game/', import.meta.url), from = (file: string) => import(new URL(`${file}.ts`, game).href), client = (file: string) => from(`apps/client/src/session/${file}`);
const { loadGameData } = await from('packages/data/src/index'), sim = await from('packages/sim/src/index'), { nextToLearn } = await from('packages/sim/src/ai/learning'), { look: lookAt } = await from('packages/sim/src/ai/look'), { Supplies } = await from('packages/sim/src/ai/supplies');
const { TestClock, testThread } = await client('test-thread'), { WorkerSession } = await client('worker-session'), { LiveSession } = await client('live-session');
const data = loadGameData(createRequire(import.meta.url)(new URL('packages/data/game_data.json', game).pathname));

/** What the tree has to know of a world, worked out with the rules of the game. */
function tried(world: World): Tried {
  const people = world.civilisations[0]!, home = world.settlements.find(({ civ }) => civ === 0)!, here = lookAt(world, people, home, data), supplies = new Supplies(here, data);
  const { technology, next, done } = people.research, known = [...people.technologies];
  // Asks for the next one again and again, as if each were learned at once: the line people would follow if nothing changed.
  const line: string[] = [], free = { ...here, research: { technology: null, done: 0, next } };
  for (let then = [...known, ...(technology ? [technology] : [])]; ;) { const id = nextToLearn({ ...free, known: new Set(then) }, data); if (!id) break; line.push(id); then = [...then, id]; free.research.next = null; }
  const copy = structuredClone(world), one = copy.civilisations[0]!;
  // One day of research, by the game's own system.
  one.research = { technology: 'mass_media', done: 0, next: null } as typeof one.research;
  sim.SYSTEMS.find(({ name }: { name: string }) => name === 'research')?.run(copy, data);
  const needed = new Set<string>(data.technologies.filter(({ era }: { era: string }) => era === 'stone').flatMap((row: { needs: { good: string }[] }) => row.needs.map(({ good }) => good)));
  return { known, technology, next, done: done / 1000, line, perDay: one.research.done / 1000, goods: Object.fromEntries([...needed].sort().map((good) => [good, { held: Math.floor(here.held(good)) / 1000, from: here.sources.some(({ resource }: { resource: { id: string } }) => resource.id === good) ? 'land' : supplies.canGet(good) ? 'made' : null }])), near: [...here.lying].sort(), waitsFor: home.reasons.find(({ goal }) => goal === 'learning')?.waitsFor ?? [] };
}

const out: Record<string, { state: GameState; tried: Tried }> = {}, looking = process.argv[2] === 'look';
const asked: [string, number, number[]][] = looking ? [7, 12, 13, 6, 21, 33].map((seed) => [`w${seed}`, seed, Array.from({ length: 16 }, (_, i) => 5 + i * 22)]) : [['ash', 12, [137, 291]], ['hill', 13, [71]], ['dry', 6, [115]]];
for (const [name, seed, days] of asked) {
  const clock = new TestClock(), world = await WorkerSession.start({ seed, civilisations: 1, size: 'medium', shape: 'continent' }, { thread: testThread({ data, clock }) }), session = new LiveSession(world);
  let day = 0;
  for (const until of days) {
    for (; day < until; day++) { clock.pass(2000); await new Promise((done) => setImmediate(done)); }
    const state = session.getState() as GameState, now = tried(await sim.loadWorld(await world.save(), data));
    out[`${name}-${until}`] = { state, tried: now };
    if (looking) console.log(name, until, state.civ, state.settlements[0]?.people, 'knows', now.known.length, '| learns', now.technology, now.done, '| next', now.next, '| line', now.line.join(' '), '|', now.perDay, 'a day | reeds', now.near.includes('reeds'));
  }
  world.close();
}
if (!looking) writeFileSync(new URL('days.json', import.meta.url), `${JSON.stringify(out)}\n`);
