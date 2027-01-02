import { Container, Sprite } from 'pixi.js';
import type { Camera } from './camera.ts';
import { atHome, countsOf } from './crowd-counts.ts';
import { GROWN_UPS, LOADED } from './crowd.ts';
import { luckOf } from './dress.ts';
import type { Times } from './errand.ts';
import { Errand } from './errand.ts';
import { Figure } from './figure.ts';
import { isOnScreen } from './pieces.ts';
import { PlaceGround } from './place-ground.ts';
import type { Line } from './road-line.ts';
import { beside, pointAt } from './road-line.ts';
import type { MapHome, SampleMap } from './sample-map.ts';
import type { Atlas } from './sprites/atlas.ts';
import { ATLAS_SCALE } from './sprites/atlas.ts';
import type { Load } from './sprites/carried.ts';
import type { TradeWay } from './trade-ways.ts';
import { storeToStore, tradeWays } from './trade-ways.ts';

const ON_FOOT = 0.7;
const CART = 0.72;
const WITH_CART = 36; // map units a second
/** How long they stay at a store, in seconds. */
const AT_STORE = 2;
/** Everybody keeps to their right, so that those who meet pass each other. */
const TO_THE_RIGHT = 3;
/** What is carried is only a picture. */
const GOODS = [
  ...(['bundle', 'wovenBasket', 'logs', 'grain'] as const),
  ...(['berries', 'hide', 'clay'] as const),
];
const goodsAt = (i: number): Load => GOODS[i % GOODS.length] ?? 'bundle';
/** Somebody this far beside the screen is not drawn. */
const SPARE = 30;

interface Carrier {
  root: Container;
  figure: Figure;
  cart: Sprite;
  home: MapHome;
  way: TradeWay;
  /** Undefined until it is worked out. */
  line: Line | undefined;
  stale: boolean;
  start: number;
  errand?: Errand;
  out: Load;
  back: Load;
}

/** People who bring goods from store to store along the roads, on their backs or with a cart. */
export class Carriers {
  readonly root = new Container({ sortableChildren: true });
  #atlas: Atlas;
  #map: SampleMap;
  #people = new Map<string, Carrier>();
  #wheel = false;
  #view: Pick<Camera, 'x' | 'y' | 'zoom' | 'width' | 'height'> | undefined;

  constructor(map: SampleMap, atlas: Atlas) {
    this.#atlas = atlas;
    this.#map = map;
    this.update(map);
  }

  /** Takes in who carries and which roads there are. Whoever keeps their road goes on with it. */
  update(map: SampleMap): void {
    this.#map = map;
    const wheel = map.wheel === true;
    const ways = tradeWays(map);
    const gone = new Set(this.#people.keys());
    for (const home of map.homes) {
      const from = ways.get(home.id);
      if (!from || !home.jobs?.some(({ kind }) => kind === 'haul')) continue;
      const { drawn = 0 } =
        countsOf(atHome(home), home.jobs).find(({ key }) => key === 'haul') ?? {};
      for (let i = 0; i < drawn; i++) {
        const way = from[i % from.length];
        if (!way) continue;
        const key = `${home.id} ${i} ${way.to.id}`;
        gone.delete(key);
        const old = this.#people.get(key);
        if (!old) this.#people.set(key, this.#make(home, way, i));
        else {
          if (!sameWay(old, home, way) || wheel !== this.#wheel) old.stale = true;
          old.home = home;
          old.way = way;
        }
      }
    }
    for (const key of gone) {
      this.#people.get(key)?.root.destroy({ children: true });
      this.#people.delete(key);
    }
    this.#wheel = wheel;
  }

  follow(camera: Camera): void {
    const { x, y, zoom, width, height } = camera;
    this.#view = { x, y, zoom, width, height };
    this.root.visible = camera.level !== 'Strategic';
  }

  /** Works out ways while `goOn` says so. Tells whether all are there. */
  prepare(time: number, goOn: () => boolean): boolean {
    for (const each of this.#people.values()) {
      if (!each.stale) continue;
      if (!goOn()) return false;
      const { home, way } = each;
      each.stale = false;
      each.line = storeToStore(
        new PlaceGround(home, this.#map),
        new PlaceGround(way.to, this.#map),
        way,
      );
      const there = each.line.length / (this.#wheel ? WITH_CART : LOADED);
      const times: Times = [there, AT_STORE, there, AT_STORE];
      if (each.errand) each.errand.change(times);
      else each.errand = new Errand(times, time + each.start);
    }
    return true;
  }

  /** With `still` nobody moves their feet. */
  animate(time: number, seconds: number, still = false): void {
    for (const each of this.#people.values()) {
      each.errand?.pass(seconds);
      if (this.root.visible) this.#show(each, time, still);
    }
  }

  /** For checking: where everybody is on the map. */
  get places(): { x: number; y: number }[] {
    return [...this.#people.values()]
      .filter(({ root }) => root.visible)
      .map(({ root: { x, y } }) => ({ x, y }));
  }

  #show(
    { root, figure, cart, line, errand, out, back, start }: Carrier,
    time: number,
    still: boolean,
  ): void {
    if (!line || !errand || !this.#view) return;
    const { leg, share } = errand;
    const going = leg < 2;
    const along = ([share, 1, 1 - share, 0][leg] ?? 0) * line.length;
    const { x, y } = beside(line, along, going ? TO_THE_RIGHT : -TO_THE_RIGHT);
    root.visible = isOnScreen({ left: x, right: x, top: y, bottom: y }, this.#view, SPARE);
    if (!root.visible) return;
    const left = Math.cos(pointAt(line, along).turn) < 0 === going;
    const walking = !still && leg % 2 === 0;
    const load = this.#wheel ? undefined : going ? out : back;
    figure.pose({ phase: walking ? time * 6 + start : undefined, load, left });
    const ahead = left ? -12 : 12;
    figure.root.position.set(this.#wheel ? ahead : 0, this.#wheel ? -0.6 : -3);
    cart.visible = this.#wheel;
    cart.scale.x = ((left ? -1 : 1) * CART) / ATLAS_SCALE;
    root.position.set(x, y);
    root.zIndex = y;
  }

  #make(home: MapHome, way: TradeWay, i: number): Carrier {
    const n = home.id * 3 + i;
    const root = this.root.addChild(new Container({ visible: false }));
    const cart = new Sprite(this.#atlas.textures.cart);
    cart.scale.set(CART / ATLAS_SCALE);
    const figure = new Figure(this.#atlas, GROWN_UPS[(n * 5 + 1) % GROWN_UPS.length] ?? 0, ON_FOOT);
    root.addChild(cart, figure.root);
    const start = luckOf(i, home.id, 9) * 270;
    const [out, back] = [goodsAt(n), goodsAt(n + 3)];
    return { root, figure, cart, home, way, line: undefined, stale: true, start, out, back };
  }
}

/** Whether two places and the roads between them are as they were. */
const sameWay = ({ home, way }: Carrier, now: MapHome, next: TradeWay): boolean =>
  home.buildings === now.buildings &&
  way.to.buildings === next.to.buildings &&
  way.roads.length === next.roads.length &&
  way.roads.every(({ course }, i) => course.points === next.roads[i]?.course.points);
