import type { GameData } from '@alive/data';
import { keepsIdeas, learningOf } from '../ai/way-of-life.ts';
import type { Civilisation } from '../civilisation.ts';
import type { Fx } from '../fx.ts';
import { add, fx, min, mul } from '../fx.ts';
import { knowledgeOf } from '../knowledge.ts';
import { learn } from '../research.ts';
import { strengthsOf } from '../roles.ts';
import type { Settlement } from '../settlement.ts';
import { takeOut } from '../store.ts';
import type { World } from '../world.ts';

/**
 * Every people learns a little, and more people learn more. What one day brings goes to the technology
 * they are learning. While they still look for its goods it is lost, but for people who keep their ideas.
 */
export function research(world: World, data: GameData): void {
  for (const people of world.civilisations) advance(people, ideasToday(world, people, data), data);
}

/** What one day brings a people. Uses up what its places read that day. */
export function ideasToday(world: World, people: Civilisation, data: GameData): Fx {
  const homes = world.settlements.filter(({ civ }) => civ === people.id);
  const thought = homes.reduce((sum, home) => add(sum, ideasOf(world, home, data)), fx(0));
  return mul(
    mul(thought, knowledgeOf(people.technologies, data).research),
    learningOf(people.habits).research,
  );
}

function advance(people: Civilisation, today: Fx, { technologies }: GameData): void {
  const { research: now } = people;
  const technology = technologies.find(({ id }) => id === now.technology);
  if (!technology) {
    const next = technologies.find(({ id }) => id === now.next);
    if (next && keepsIdeas(people.habits)) now.done = min(next.research, add(now.done, today));
    return;
  }
  now.done = add(now.done, today);
  if (now.done >= technology.research) learn(people, technology.id);
}

/** What one place finds out in a day: from its people, and from what is written down. */
function ideasOf(world: World, home: Settlement, data: GameData): Fx {
  const { perPersonPerDay, knowledgeGoodsPerDay } = data.defaults.research;
  const store = world.stores.find(({ id }) => id === home.store);
  let ideas = mul(home.people, perPersonPerDay);
  for (const { id, researchPerDay } of data.knowledgeGoods) {
    const made = data.recipes.find(({ makes }) => makes === id)?.building;
    const rooms = home.buildings.filter((building) => building === made).length;
    for (let i = 0; i < rooms && store; i++) {
      // A part of a day's tablets brings that part of the ideas.
      ideas = add(ideas, mul(researchPerDay, takeOut(store, id, knowledgeGoodsPerDay)));
    }
  }
  return mul(ideas, strengthsOf(home, data).research);
}
