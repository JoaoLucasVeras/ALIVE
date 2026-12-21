import { personAt, VISITOR } from '../../../../game/apps/client/src/render/sprites/people.ts';
import { put } from './art.ts';
import { random, type Spot } from './land.ts';

/** The first camp, exactly as in mockup 0.1. Places, speeds and order are the mockup's, measured from the fire. */
const TENTS = [[-34, -10, 1], [2, -26, 1.1], [36, -8, 1]] as const;
const BUSHES = [[-72, 30], [-86, 18], [-60, 46]] as const;
const GROVE = [[-66, -46], [-84, -34], [-96, -50], [-78, -62]] as const;
const BASKETS = [[58, 8], [69, 10], [63, 16]] as const;
const SITE = [-14, 62] as const;
const WORKERS = [0, 1, 3, 5, 6, 8];
const TRADER = 9;

type Pair = readonly [number, number];
function sway(a: Pair, b: Pair, time: number, person: number, speed: number): Spot {
  const u = (1 - Math.cos(time * speed + person * 1.7)) / 2;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}
function goal(person: number, time: number): Spot {
  const worker = WORKERS.indexOf(person);
  const bush = BUSHES[worker];
  if (bush) return sway([bush[0] + 9, bush[1] + 5 + worker], [44 - worker * 2, 16], time, person, 0.42);
  if (worker >= 0) return [SITE[0] + Math.cos(worker * 1.3) * 19, SITE[1] + 3 + Math.sin(worker * 1.3) * 6];
  if (person === 4 || person === 7) return sway([-48, 50], [-24, 26], time, person, 0.5);
  if (person === TRADER) return sway([50, -2], [74, -12], time, person, 0.35);
  const angle = (person / 10) * 6.283;
  return [Math.cos(angle) * 25, 6 + Math.sin(angle) * 13];
}
const people = Array.from({ length: 10 }, (_, i) => {
  const rd = random(i * 77 + 5);
  rd();
  const [x, y] = goal(i, 0);
  return { x, y, phase: rd() * 6.28, i };
});

/** Trees keep away from the tents and the baskets. */
export const clearOfCamp = (x: number, y: number, cx: number, cy: number): boolean =>
  Math.hypot(x - cx, y - cy) > 46 && Math.hypot(x - cx - 62, y - cy - 8) > 26;

export function drawCamp(c: CanvasRenderingContext2D, cx: number, cy: number, zoom: number, time: number, seconds: number): void {
  const add = (name: string, x: number, y: number, size = 1, tall = 1): void => put(c, name, cx + x, cy + y, size, zoom, tall);
  for (const [x, y, size] of TENTS) add('tent', x, y, size);
  const flicker = 1 + Math.sin(time * 9) * 0.12;
  add('fireGlow', 0, 4, flicker);
  add('firewood', 0, 0);
  add('flame', 0, 5, 1, (5 + 8 * flicker) / 13);
  for (const [x, y] of BUSHES) add('berryBush', x, y);
  for (const [x, y] of GROVE) add('tree', x, y, 9 / 8);
  add('stump', -104, -32);
  for (const [x, y] of BASKETS) add('basket', x, y);
  add('houseFrame', SITE[0], SITE[1]);
  const along = seconds === 0 && time === 0 ? 0.6 : Math.min(1, (time * 0.11) % 1.4);
  const arriving = along > 0 && along < 1 && seconds > 0;
  add(personAt(VISITOR, arriving ? time * 6 : undefined), 46 - 30 * along, -92 + 46 * along);
  const drawn = people.map((p) => {
    const [x, y] = goal(p.i, time);
    const away = Math.hypot(x - p.x, y - p.y);
    const share = seconds === 0 ? 1 : Math.min(1, (seconds * 34) / (away || 1));
    p.x += (x - p.x) * share;
    p.y += (y - p.y) * share;
    const walking = seconds > 0 && (away * share) / seconds > 4;
    return { ...p, name: personAt(p.i, walking ? time * 6 + p.phase : undefined) };
  });
  const trader = drawn[TRADER]!;
  add('basket', trader.x + 8, trader.y + 2);
  drawn.sort((a, b) => a.y - b.y).forEach((p) => add(p.name, p.x, p.y));
}
