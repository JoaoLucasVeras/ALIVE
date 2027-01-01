import type { Point } from '@alive/hex';
import type { Container } from 'pixi.js';
import type { Count } from './crowd-counts.ts';
import { REST } from './crowd-counts.ts';
import { luckOf } from './dress.ts';
import type { Times } from './errand.ts';
import { Errand } from './errand.ts';
import { Figure } from './figure.ts';
import { jobLook } from './job-looks.ts';
import type { PlaceGround } from './place-ground.ts';
import { WET } from './place-ground.ts';
import type { Line } from './road-line.ts';
import { pointAt } from './road-line.ts';
import type { Atlas } from './sprites/atlas.ts';
import { LOOKS } from './sprites/people.ts';
import type { StandingOn } from './work-spots.ts';
import { workSpots } from './work-spots.ts';

/** Who has a job, and who is at home, with more children among them. From `LOOKS`. */
export const GROWN_UPS = [0, 1, 2, 3, 5, 6, 8, 9] as const;
const AT_HOME = [4, 2, 7, 9, 0, 4, 5, 7, 1, 3] as const;
const WALKING = 30; // map units a second
const RUNNING = 42; // children at play
export const LOADED = 24;
/** Whoever got another job walks over from where they are, at most this fast. */
const HURRY = 60;
/** More places than this nobody looks for one job. */
const MOST_SPOTS = 24;
/** Where the second and third person at one spot stand. */
const ASIDE = [
  [7, 4],
  [-7, -4],
  [-7, 4],
  [7, -4],
] as const;

interface Villager {
  key: string;
  /** They are the first, second, … who does this. */
  number: number;
  figure: Figure;
  /** From home or the store to their work. Undefined until it is worked out. */
  line?: Line;
  /** The line belongs to an older state of the place. */
  stale: boolean;
  errand?: Errand;
  /** Where they are drawn. Undefined while nobody sees them. */
  at: Point | undefined;
}

const isChild = (look: number): boolean => LOOKS[look]?.small === true;

/** The people of one place, each at the job the numbers say. They are part of the picture only. */
export class Crowd {
  #here: PlaceGround;
  #on: StandingOn;
  #layer: Container;
  #atlas: Atlas;
  #size: number;
  #people: Villager[] = [];
  #spots = new Map<string, { found: Point[]; search: Iterator<Point>; tried: number }>();

  constructor(here: PlaceGround, on: StandingOn, layer: Container, atlas: Atlas) {
    this.#here = here;
    this.#on = on;
    this.#layer = layer;
    this.#atlas = atlas;
    this.#size = here.home.first ? 1 : 0.7;
  }

  /** Takes in who does what. Whoever keeps their job goes on with it. */
  show(counts: readonly Pick<Count, 'key' | 'drawn'>[]): void {
    const wanted = new Map(counts.map(({ key, drawn }) => [key, drawn]));
    const free: Villager[] = [];
    this.#people = this.#people.filter((each) => {
      if (each.number < (wanted.get(each.key) ?? 0)) return true;
      free.push(each);
      return false;
    });
    for (const [key, many] of wanted) {
      const there = this.#people.filter((each) => each.key === key).length;
      for (let number = there; number < many; number++) {
        const looks = key === REST ? AT_HOME : GROWN_UPS;
        const look = looks[(number * 3 + key.length + this.#here.home.id) % looks.length] ?? 0;
        const old = free.pop();
        const figure = old?.figure ?? new Figure(this.#atlas, look, this.#size);
        figure.look = look;
        if (!old) {
          figure.root.visible = false;
          this.#layer.addChild(figure.root);
        }
        this.#people.push({ key, number, figure, stale: true, at: old?.at });
      }
    }
    for (const { figure } of free) figure.destroy();
  }

  /** The place changed: new houses, other trees. Everybody finds a new way, one after another. */
  move(here: PlaceGround): void {
    this.#here = here;
    this.#spots.clear();
    for (const each of this.#people) each.stale = true;
  }

  /** Works out ways while `goOn` says so. Tells whether all are there. */
  prepare(time: number, goOn: () => boolean): boolean {
    for (const each of this.#people) {
      if (!each.stale) continue;
      if (!goOn()) return false;
      each.stale = false;
      each.line = this.#lineFor(each.key, each.number);
      const times = this.#timesOf(each, each.line);
      if (each.errand) each.errand.change(times);
      else {
        const { key, number } = each;
        const luck = luckOf(number, key.length * 31 + key.charCodeAt(0), this.#here.home.id + 3);
        each.errand = new Errand(times, time + luck * 60);
      }
    }
    return true;
  }

  animate(time: number, seconds: number): void {
    for (const each of this.#people) this.#step(each, time, seconds);
  }

  /** Everybody is at work, and nobody moves. */
  stand(): void {
    for (const each of this.#people) {
      if (!each.line) continue;
      const { key, line, figure } = each;
      const { x, y, turn } = pointAt(line, line.length);
      const { act, tool } = jobLook(key);
      const busy = key !== REST && act !== 'still';
      figure.pose({
        lean: busy && act === 'bend' ? 0.2 : 0,
        tool,
        turn: !busy ? 0.3 : act === 'swing' ? 0.69 : act === 'bend' ? 1.04 : 0.25,
        left: key !== 'wood' && Math.cos(turn) < 0,
      });
      this.#put(each, { x, y });
    }
  }

  /** Nobody looks. Everybody goes on from here when they are seen again. */
  hide(): void {
    for (const each of this.#people) {
      each.figure.root.visible = false;
      each.at = undefined;
    }
  }

  /** For checking: where everybody is, seen from the fire. */
  get places(): (Point & { key: string })[] {
    return this.#people.flatMap(({ key, at }) => (at ? [{ key, x: at.x, y: at.y }] : []));
  }

  #timesOf({ key, number, figure }: Villager, { length }: Line): Times {
    const { stay } = jobLook(key);
    const child = isChild(figure.look);
    const pace = key === REST && child ? RUNNING : WALKING;
    const rest = key === REST ? (child ? 2 : 12 + (number % 7)) : 1.6;
    return [length / pace, stay + (number % 4), length / (key === REST ? pace : LOADED), rest];
  }

  #step(each: Villager, time: number, seconds: number): void {
    const { key, number, line, errand, figure } = each;
    if (!line || !errand) return;
    errand.pass(seconds);
    const { leg, share, gone } = errand;
    const { act, tool, load } = jobLook(key);
    const along = [share, 1, 1 - share, 0][leg] ?? 0;
    const place = pointAt(line, along * line.length);
    const working = leg === 1;
    const coming = leg === 2;
    let { x } = place;
    let left = Math.cos(place.turn) < 0 !== coming;
    if (working && key === 'wood') left = false;
    const stalks = working && act === 'stalk';
    if (stalks) {
      const go = gone * 0.55 + number;
      x += (Math.sin(go) - Math.sin(number)) * 11;
      left = Math.cos(go) < 0;
    } else if (working && (key === 'grain' || key === 'wild_grain')) {
      x += Math.sin(gone * 0.5) * 5;
    }

    const from = each.at ?? { x, y: place.y };
    const away = Math.hypot(x - from.x, place.y - from.y);
    const part = Math.min(1, (HURRY * seconds) / (away || 1));
    const late = away > 0.01 && part < 1;
    if (late && seconds > 0) left = x < from.x;
    const at = { x: from.x + (x - from.x) * part, y: from.y + (place.y - from.y) * part };
    if (away <= 0.01) Object.assign(at, { x, y: place.y });

    const moving = seconds > 0 && (late || leg === 0 || coming || stalks);
    const busy = working && !late;
    const beat = Math.sin(time * (act === 'swing' ? 4.6 : 2.6) + number * 1.7);
    let [lean, turn] = [0, 0.3];
    if (busy && act === 'bend') [lean, turn] = [0.16 + beat * 0.1, 0.9 + beat * 0.35];
    else if (busy && act === 'swing') [lean, turn] = [beat * 0.07, 0.35 + beat * 0.85];
    else if (busy) turn = 0.25;
    figure.pose({
      phase: moving ? time * 6 + number : undefined,
      lean,
      tool: coming ? undefined : tool,
      turn,
      load: coming ? load : undefined,
      left,
    });
    this.#put(each, at);
  }

  #put(each: Villager, at: Point): void {
    each.at = at;
    const { root } = each.figure;
    root.visible = true;
    root.position.set(at.x, at.y);
    root.zIndex = at.y + 5 * this.#size;
  }

  #lineFor(key: string, number: number): Line {
    const here = this.#here;
    const { store, home } = here;
    const luck = (n: number): number => luckOf(number, n, home.id * 7 + key.length);
    if (key === REST) {
      const angle = (number * 2.4) % 6.283;
      const [wide, deep] = home.first ? [26, 14] : [19, 12];
      const seat = { x: Math.cos(angle) * wide, y: 7 + Math.sin(angle) * deep };
      const houses = here.buildings('house');
      const door = houses[(number * 5) % Math.max(1, houses.length)];
      return here.way(
        seat,
        door ? { x: door.x, y: door.y + 16 * door.size } : { x: seat.x * 1.7, y: seat.y + 16 },
      );
    }
    const nearby = { x: store.x + 14, y: store.y + 10 };
    if (key === 'haul') {
      const houses = here.buildings('house');
      const door = houses[(number * 3 + 1) % Math.max(1, houses.length)];
      return here.way(store, door ? { x: door.x, y: door.y + 16 * door.size } : nearby);
    }
    if (key === 'learn') {
      // Somebody tells, and the others sit around them.
      const at = this.#spotFor(key, 0)?.at ?? { x: 0, y: 30 };
      if (number === 0) return here.way(store, at);
      const angle = 0.5 + number * 0.9;
      return here.way(store, {
        x: at.x + Math.cos(angle) * 11,
        y: at.y + 3 + Math.sin(angle) * 6,
      });
    }
    const spot = this.#spotFor(key, number);
    if (!spot) return here.way(store, nearby);
    const { at, again } = spot;
    const aside = ([a, b]: readonly [number, number]): Point => ({
      x: at.x + a * again,
      y: at.y + b * again,
    });
    const to = ASIDE.map(aside).find((each) => here.toRiver(each) > WET) ?? at;
    return here.way({ x: store.x + (luck(1) - 0.5) * 14, y: store.y + luck(2) * 6 }, to);
  }

  /** A place for the next one who does this job, and how many stand there already. */
  #spotFor(key: string, number: number): { at: Point; again: number } | undefined {
    let spots = this.#spots.get(key);
    if (!spots) {
      spots = { found: [], search: workSpots(key, this.#here, this.#on), tried: 0 };
      this.#spots.set(key, spots);
    }
    const { found, search } = spots;
    while (found.length <= number && spots.tried < MOST_SPOTS) {
      const next = search.next();
      if (next.done) break;
      spots.tried++;
      const way = this.#here.way(this.#here.store, next.value).points;
      if (way.every((at) => this.#here.toRiver(at) > WET - 1)) found.push(next.value);
    }
    const at = found[number % Math.max(1, found.length)];
    return at && { at, again: Math.floor(number / found.length) };
  }
}
