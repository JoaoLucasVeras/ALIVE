import type { GameData } from '@alive/data';
import { shareWorkers } from '../jobs.ts';
import { workersOf } from '../population.ts';
import type { World } from '../world.ts';

/** Everyone who can work gets a job for the day, by the plan of the place they live in. */
export function assignLabour(world: World, data: Pick<GameData, 'defaults'>): void {
  for (const home of world.settlements) {
    home.jobs = shareWorkers(workersOf(home, data), home.plan);
  }
}
