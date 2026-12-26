import type { Guidance } from '@alive/sim';
import type { SpriteName } from './sprites/catalogue.ts';
import { TREE_IN_CAMP } from './sprites/wild.ts';

/**
 * How the Stone era camp of mockup 0.1 acts out a way of life: what stands around it, and where
 * everybody is. Places, speeds and order are the mockup's, measured from the fire. It is only for
 * show; the simulation decides what people really do.
 */
export type WayOfLife = Guidance['wayOfLife'];
export type Spot = readonly [x: number, y: number];

export const MIDDLE_WAY: WayOfLife = {
  work: 1,
  food: 1,
  land: 1,
  learning: 1,
  newcomers: 1,
  neighbours: 1,
};

/** The ten people, by number. The six workers are the rest. */
export const ELDER = 2;
export const CHILDREN: readonly number[] = [4, 7];
export const TRADER = 9;
const WORKERS = [0, 1, 3, 5, 6, 8];

const BUSHES = [
  [-72, 30],
  [-86, 18],
  [-60, 46],
] as const;
/** From back to front, with how many of them have to stand before this one does too. */
const GROVE = [
  { at: [-78, -62], from: 4, tree: 'leafyC' },
  { at: [-96, -50], from: 3, tree: 'firA' },
  { at: [-66, -46], from: 1, tree: 'leafyA' },
  { at: [-84, -34], from: 2, tree: 'leafyB' },
  { at: [-104, -32], from: 5, tree: 'firB' },
] as const;
const SAPLINGS = [
  [-58, -32],
  [-74, -22],
  [-92, -18],
] as const;
const LOGS = [
  [-84, -13],
  [-84, -8],
  [-84, -3],
] as const;
const STORE = [58, 8] as const;
const BASKETS = [
  [0, 0],
  [11, 2],
  [5, 8],
  [16, 9],
  [22, 1],
  [-6, 8],
] as const;
const BOWLS = [
  [-12, 16],
  [12, 16],
  [0, 20],
] as const;
/** Where something is being built. */
const SITE = [-14, 62] as const;
/** Where the young learn, or where new things are tried. */
export const SCHOOL = [40, 34] as const;
const BANK = [74, -12] as const;
const FENCE_POSTS = 34;

export interface Prop {
  name: SpriteName;
  at: Spot;
  size: number;
}

/** Everything that stands around a camp that lives this way, from back to front. */
export function propsOf({ work, food, land, learning, newcomers }: WayOfLife): Prop[] {
  const props: Prop[] = [];
  const add = (name: SpriteName, [x, y]: Spot, size = 1): void =>
    void props.push({ name, at: [x, y], size });

  for (const spot of BUSHES) add('berryBush', spot);
  const trees = [5, 4, 1][land] ?? 4;
  for (const { at, from, tree } of GROVE) {
    // A tree stands on its foot, where the mockup's round ones lie around their middle.
    if (from <= trees) add(tree, [at[0], at[1] + 6], TREE_IN_CAMP);
    else add('stump', at);
  }
  if (land === 0) for (const [x, y] of SAPLINGS) add('leafyA', [x, y + 2], TREE_IN_CAMP / 2.8);
  if (land === 2) for (const spot of LOGS) add('log', spot);
  for (const [x, y] of BASKETS.slice(0, [6, 3, 1][food]))
    add('basket', [STORE[0] + x, STORE[1] + y]);
  if (food === 2) for (const spot of BOWLS) add('bowl', spot);
  if (work === 2) {
    add('smallHouse', [SITE[0], SITE[1] - 6], 1.7);
    add('smallHouse', [SITE[0] - 34, SITE[1] - 4], 1.2);
  } else add(work === 0 ? 'housePosts' : 'houseFrame', SITE);
  if (learning === 2) add('bench', SCHOOL);
  if (newcomers === 2) for (const spot of fence()) add('fencePost', spot);
  return props;
}

/** Posts all around the camp, with a way in at the top and one towards the river. */
function fence(): Spot[] {
  const angles = Array.from({ length: FENCE_POSTS }, (_, i) => (i / FENCE_POSTS) * 6.283);
  return angles
    .filter((angle) => !(angle > 4.95 && angle < 5.35) && !(angle > 0.05 && angle < 1.15))
    .map((angle) => [-16 + Math.cos(angle) * 104, 2 + Math.sin(angle) * 78]);
}

/** How many strangers come to visit. */
export const visitorsOf = ({ newcomers }: WayOfLife): number => [3, 1, 0][newcomers] ?? 0;

/** Back and forth between two spots. */
function sway(from: Spot, to: Spot, time: number, person: number, speed: number): Spot {
  const along = (1 - Math.cos(time * speed + person * 1.7)) / 2;
  return [from[0] + (to[0] - from[0]) * along, from[1] + (to[1] - from[1]) * along];
}

/** A person's place around the fire. */
export function seatOf(person: number): Spot {
  const angle = (person / 10) * 6.283;
  return [Math.cos(angle) * 25, 6 + Math.sin(angle) * 13];
}

/** Where somebody wants to be at this moment, `time` in seconds. */
export function placeOf(person: number, time: number, way: WayOfLife): Spot {
  const worker = WORKERS.indexOf(person);
  if (worker >= 0) return workplace(person, worker, time, way);
  const [schoolX, schoolY] = SCHOOL;
  if (person === ELDER && way.learning === 0) return SCHOOL;
  if (CHILDREN.includes(person)) {
    const first = person === CHILDREN[0];
    if (way.learning === 0) return [schoolX + (first ? -9 : 9), schoolY + 8];
    if (way.learning === 2) return [schoolX - 5 + (person - 4) * 3, schoolY + 9];
    return sway([-48, 50], [-24, 26], time, person, 0.5);
  }
  if (person === TRADER && way.neighbours < 2) return sway([50, -2], BANK, time, person, 0.35);
  return seatOf(person);
}

function workplace(person: number, worker: number, time: number, way: WayOfLife): Spot {
  if (way.learning === 2 && worker === 5) return [SCHOOL[0] + 6, SCHOOL[1]];
  const gatherers = [5, 3, 1][way.work] ?? 3;
  if (worker < gatherers) {
    const [x, y] = BUSHES[worker % 3] ?? BUSHES[0];
    const store: Spot = [STORE[0] - 14 - worker * 2, STORE[1] + 8];
    return sway([x + 9, y + 5 + worker], store, time, person, 0.42);
  }
  if (way.land === 2 && worker === 4) return sway([-72, -36], [-64, -2], time, person, 0.4);
  const angle = worker * 1.3;
  return [SITE[0] + Math.cos(angle) * 19, SITE[1] + 3 + Math.sin(angle) * 6];
}
