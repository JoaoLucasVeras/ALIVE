import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { testMap } from '@alive/mapgen';
import { expect, it } from 'vitest';
import { fx } from '../fx.ts';
import { hashWorld } from '../hash-world.ts';
import type { WorkPlan } from '../jobs.ts';
import { deserialize, serialize } from '../save/index.ts';
import { createSettlement } from '../settlement.ts';
import { step } from '../step.ts';
import type { World } from '../world.ts';
import { createWorld } from '../world.ts';
import { WITHOUT_AI } from './index.ts';

const data = loadGameData(gameData);
const plan = (): WorkPlan => [
  { kind: 'gather', resource: 'berries', share: fx(2) },
  { kind: 'build', share: fx(1) },
];
/** Places without a store, so that nobody is born or starves. */
function places(...people: number[]): World {
  const world = createWorld({ seed: 1, civilisations: 3 }, data, testMap());
  people.forEach((count, id) => {
    world.settlements.push({
      ...createSettlement(id, 0, 45 + id),
      people: fx(count),
      plan: plan(),
    });
  });
  return world;
}
const jobs = (world: World) => world.settlements.map((home) => home.jobs.map((job) => job.workers));

it('gives six of ten people a job on the first tick of the day', () => {
  const world = places(10, 20.9, 1);
  step(world, data, [], WITHOUT_AI);
  expect(jobs(world)).toEqual([[4, 2], [8, 4], []]);
});

it('follows a new plan, and more or fewer people, the next day and not before', () => {
  const world = places(10);
  step(world, data, [], WITHOUT_AI);
  const [home] = world.settlements;
  if (!home) throw new Error('no place');
  home.plan = [{ kind: 'learn', share: fx(1) }];
  home.people = fx(5);
  for (let i = 1; i < 20; i++) step(world, data, [], WITHOUT_AI);
  expect(jobs(world)).toEqual([[4, 2]]);
  step(world, data, [], WITHOUT_AI);
  expect(home.jobs).toEqual([{ kind: 'learn', workers: 3 }]);
});

it('leaves a place without a plan without jobs', () => {
  const world = places(10);
  for (const home of world.settlements) home.plan = [];
  step(world, data, [], WITHOUT_AI);
  expect(jobs(world)).toEqual([[]]);
});

it('is part of the saved world and its fingerprint', () => {
  const world = places(10);
  step(world, data, [], WITHOUT_AI);
  const back = deserialize(serialize(world));
  expect(back.settlements).toEqual(world.settlements);
  const [home] = back.settlements;
  if (home) home.plan.reverse();
  expect(hashWorld(back)).not.toBe(hashWorld(world));
});
