import type { System } from '../system.ts';
import { applyCommands } from './apply-commands.ts';
import { planDay } from '../ai/plan-day.ts';
import { updateSight } from '../sight.ts';
import { construct } from './construction.ts';
import { craft } from './crafting.ts';
import { runDummy } from './dummy.ts';
import { eat } from './eating.ts';
import { runEnvironment } from './environment.ts';
import { gather } from './gathering.ts';
import { assignLabour } from './labour.ts';
import { moveMovers } from './movers.ts';
import { updatePopulation } from './population.ts';
import { research } from './research.ts';
import { spoil } from './spoilage.ts';
import { spreadPlaces } from './spreading.ts';
import { keepStores } from './stores.ts';
import { updateTerritory } from './territory.ts';
import { growTiers } from './tiers.ts';
import { handOutTools } from './tools.ts';

const AI = 'civilisation AI';
const notBuiltYet = (): void => undefined;

/** Every system, in the order it runs. The order comes from docs/ENGINE_DESIGN.md. */
export const SYSTEMS: readonly System[] = [
  { name: 'commands', every: 'tick', run: applyCommands },
  { name: 'movers', every: 'tick', run: moveMovers },
  {
    name: AI,
    every: 'day, in slices',
    rows: (world) => world.civilisations,
    run: planDay,
  },
  { name: 'labour', every: 'day', run: assignLabour },
  { name: 'tools', every: 'day', run: handOutTools },
  { name: 'gathering', every: 'day', run: gather },
  { name: 'crafting', every: 'day', run: craft },
  { name: 'construction', every: 'day', run: construct },
  { name: 'stores', every: 'day', run: keepStores },
  { name: 'eating', every: 'day', run: eat },
  { name: 'spoilage', every: 'day', run: spoil },
  { name: 'population', every: 'day', run: updatePopulation },
  { name: 'tiers', every: 'day', run: growTiers },
  { name: 'spreading', every: 'day', run: spreadPlaces },
  { name: 'research', every: 'day', run: research },
  { name: 'territory', every: 'day', run: updateTerritory },
  { name: 'diplomacy', every: 'day', run: notBuiltYet },
  { name: 'sight', every: 'day', run: updateSight },
  { name: 'environment', every: 'day', run: runEnvironment },
  { name: 'decisions', every: 'day', run: notBuiltYet },
  { name: 'victory', every: 'day', run: notBuiltYet },
  // Only for testing. Remove it once real systems change the world.
  { name: 'dummy', every: 'tick', run: runDummy },
];

/** Every system but the AI, for tests and tools that say themselves who works where. */
export const WITHOUT_AI: readonly System[] = SYSTEMS.filter(({ name }) => name !== AI);
