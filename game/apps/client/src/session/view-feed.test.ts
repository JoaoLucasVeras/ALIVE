import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { neighbourIds } from '@alive/hex';
import { isWater, testMap } from '@alive/mapgen';
import type { System, World } from '@alive/sim';
import {
  buildRoad,
  createSettlement,
  createWorld,
  cutRoad,
  depositsIn,
  farm,
  FOG,
  fx,
  openStore,
  putIn,
  reveal,
  rng,
  setClaim,
  step,
  SYSTEMS,
  takeFrom,
  updateSight,
} from '@alive/sim';
import { describe, expect, it } from 'vitest';
import type { PlayerView } from './player-view.ts';
import { applyChanges, viewWorld } from './player-view.ts';
import { sameData } from './same-data.ts';
import { ViewFeed } from './view-feed.ts';

const data = loadGameData(gameData);

/** Three peoples, each with a camp and a scout. */
function camps(seed = 5): World {
  const world = createWorld({ seed, civilisations: 3 }, data, testMap());
  world.starts.forEach((region, civ) => {
    world.settlements.push(createSettlement(civ, civ, region));
    world.movers.push({ id: civ, civ, kind: 'scout', region });
    const home = world.regions[region];
    if (home) home.owner = civ;
  });
  updateSight(world, data);
  return world;
}

/** Stirs everything a view can show, on any tick, as the rules of later steps will. */
const stir: System = {
  name: 'stir',
  every: 'tick',
  run(world) {
    const luck = rng.createStream(world.seed, `stir ${world.tick}`);
    const any = <T>(list: readonly T[]): T => list[rng.int(luck, list.length)] as T;
    const region = any(world.regions);
    const people = any(world.civilisations);
    for (const mover of world.movers) {
      if (rng.chance(luck, fx(0.2))) mover.region = any(neighbourIds(world.size, mover.region));
    }
    switch (rng.int(luck, 16)) {
      case 0:
        region.owner = rng.chance(luck, fx(0.3)) ? null : people.id;
        break;
      case 1:
        setClaim(region, people.id, fx(rng.int(luck, 3)));
        break;
      case 2:
        for (const deposit of depositsIn(world, region.id)) takeFrom(deposit, fx(40));
        break;
      case 3:
        if (region.fertility > 0) farm(region, data);
        break;
      case 4:
        reveal(world, people.id, [region.id]);
        break;
      case 5:
        people.trust = [{ civ: (people.id + 1) % 3, value: fx(rng.int(luck, 9)) }];
        break;
      case 6: {
        const { revealedBy } = any(data.deposits);
        if (revealedBy && !people.technologies.includes(revealedBy)) {
          people.technologies = [...people.technologies, revealedBy].sort();
        }
        break;
      }
      case 7: {
        const id = (world.settlements.at(-1)?.id ?? -1) + 1;
        world.settlements.push(createSettlement(id, people.id, region.id));
        break;
      }
      case 8:
        if (world.settlements.length > 1)
          world.settlements.splice(rng.int(luck, world.settlements.length), 1);
        break;
      case 9: {
        const place = any(world.settlements);
        place.people = fx(rng.int(luck, 90));
        break;
      }
      case 10: {
        const place = any(world.settlements);
        place.civ = people.id;
        break;
      }
      case 11:
        world.movers = world.movers.filter(({ id }) => id !== rng.int(luck, 40));
        world.movers.push({
          id: (world.movers.at(-1)?.id ?? -1) + 1,
          civ: people.id,
          kind: 'scout',
          region: region.id,
        });
        break;
      case 12: {
        const next = world.regions[any(neighbourIds(world.size, region.id))];
        if (next && !isWater(next) && !isWater(region)) buildRoad(world, region.id, next.id);
        break;
      }
      case 13: {
        const road = world.roads[0];
        if (road) cutRoad(world, road.from, road.to);
        break;
      }
      case 14: {
        const place = any(world.settlements);
        if (place.store === null && !world.stores.some(({ id }) => id === place.id)) {
          openStore(world, place);
        }
        break;
      }
      case 15:
        if (world.stores.length > 0) putIn(any(world.stores), 'wood', fx(rng.int(luck, 9)));
    }
  },
};

describe('what the screen is told', () => {
  it.each([0, 1, 2])('always adds up to the whole view, for people %i', (people) => {
    const world = camps(people);
    const feed = new ViewFeed(world, people, data);
    let screen: PlayerView = structuredClone(feed.told);
    for (let i = 0; i < 1000; i++) {
      step(world, data, [], [...SYSTEMS, stir]);
      const changes = feed.next(world);
      if (changes) screen = applyChanges(screen, structuredClone(changes));
      const whole = viewWorld(world, people, data);
      if (!sameData(screen, whole)) expect(screen).toEqual(whole);
      if (!sameData(feed.told, whole)) expect(feed.told).toEqual(whole);
    }
    // The game above really did show, change and take away things.
    expect(screen.regions.filter(Boolean).length).toBeGreaterThan(50);
    expect(screen.civilisation.technologies.length).toBeGreaterThan(0);
  });

  it('is only the time when nothing else happens, and nothing at all when time stands still', () => {
    const world = camps();
    const feed = new ViewFeed(world, 0, data);
    step(world, data);
    step(world, data);
    feed.next(world);
    step(world, data);
    expect(feed.next(world)).toEqual({ tick: 3 });
    expect(feed.next(world)).toBeUndefined();
  });

  it('is one store when something is put in it', () => {
    const world = camps();
    for (const place of world.settlements) openStore(world, place);
    const feed = new ViewFeed(world, 0, data);
    const [own, other] = world.stores;
    if (own) putIn(own, 'berries', fx(3));
    if (other) putIn(other, 'berries', fx(5));
    const changed = [{ id: 0, goods: [{ good: 'berries', amount: 3000 }] }];
    expect(feed.next(world)).toEqual({ tick: 0, stores: { changed, removed: [] } });
  });

  it('is one region when one region changes', () => {
    const world = camps();
    const feed = new ViewFeed(world, 0, data);
    const home = world.starts[0] ?? 0;
    setClaim(world.regions[home] as World['regions'][number], 0, fx(2));
    const changes = feed.next(world);
    expect(changes?.regions?.map(({ land }) => land.id)).toEqual([home]);
    expect(Object.keys(changes ?? {})).toEqual(['tick', 'regions']);
  });

  it('leaves out land the player never saw, and who holds land it does not see now', () => {
    const world = camps();
    const feed = new ViewFeed(world, 0, data);
    const unseen = world.regions.filter(({ fog }) => fog[0] === FOG.unknown);
    expect(unseen.length).toBeGreaterThan(0);
    for (const region of unseen) region.owner = 1;
    expect(feed.next(world)).toBeUndefined();
    for (const { id } of unseen) expect(feed.told.regions[id]).toBeNull();
    const [first] = unseen;
    if (!first) return;
    reveal(world, 0, [first.id]);
    expect(feed.next(world)?.regions).toMatchObject([{ land: { id: first.id }, now: null }]);
  });

  it('leaves out other peoples, their places, their stores and their scouts', () => {
    const world = camps();
    for (const place of world.settlements) openStore(world, place);
    const { told } = new ViewFeed(world, 1, data);
    expect(told.civilisation.id).toBe(1);
    expect(told.settlements.map(({ civ }) => civ)).toEqual([1]);
    expect(told.stores.map(({ id }) => id)).toEqual([1]);
    expect(told.movers.map(({ civ }) => civ)).toEqual([1]);
    expect(told.start).toBe(world.starts[1]);
  });

  it('shows ore only from the day the people can find it', () => {
    const world = camps();
    for (const region of world.regions) region.fog[0] = FOG.visible;
    const kind = data.deposits.find(
      ({ revealedBy, resources }) =>
        revealedBy && world.deposits.some(({ resource }) => resources.includes(resource)),
    );
    const hidden = (view: PlayerView): number =>
      view.regions.filter(
        (region) =>
          region?.land.resources.some((id) => kind?.resources.includes(id)) ||
          region?.now?.deposits.some(({ resource }) => kind?.resources.includes(resource)),
      ).length;
    const feed = new ViewFeed(world, 0, data);
    expect(hidden(feed.told)).toBe(0);
    world.civilisations[0]?.technologies.push(kind?.revealedBy ?? '');
    const changes = feed.next(world);
    expect(hidden(feed.told)).toBeGreaterThan(0);
    // Only the land that holds it is sent again.
    expect(changes?.regions).toHaveLength(hidden(feed.told));
  });

  it('is a copy: the world going on does not change it', () => {
    const world = camps();
    const feed = new ViewFeed(world, 0, data);
    const before = JSON.stringify(feed.told);
    const { told } = feed;
    for (let i = 0; i < 40; i++) step(world, data, [], [...SYSTEMS, stir]);
    expect(JSON.stringify(told)).toBe(before);
  });

  it('refuses a people that does not play', () => {
    expect(() => new ViewFeed(camps(), 3, data)).toThrow('No people 3');
  });
});

describe('comparing plain data', () => {
  it('finds any difference', () => {
    const value = { a: 1, b: [1, { c: null }], d: { e: 'x' } };
    expect(sameData(value, structuredClone(value))).toBe(true);
    for (const other of [
      { ...value, a: 2 },
      { ...value, b: [1] },
      { ...value, b: [1, { c: 0 }] },
      { ...value, d: {} },
      { ...value, d: { e: 'x', f: 1 } },
      { a: 1, b: value.b },
      { ...value, f: undefined },
      [value],
      null,
      undefined,
    ]) {
      expect(sameData(value, other)).toBe(false);
      expect(sameData(other, value)).toBe(false);
    }
    expect(sameData([], {})).toBe(false);
    expect(sameData({}, [])).toBe(false);
  });
});
