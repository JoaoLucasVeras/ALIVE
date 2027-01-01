// The whole game as it is, in one page. Its thread comes from inside the page, and the parts of the map that are drawn again light up.
import { Graphics, Ticker } from '../../../../game/node_modules/pixi.js/lib/index.mjs';
import type { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';
import { RoadCrew } from '../../../../game/apps/client/src/render/road-crew.ts';
import { beside } from '../../../../game/apps/client/src/render/road-line.ts';
import type { Piece } from '../../../../game/apps/client/src/render/pieces.ts';

declare const THREAD: string;
declare const ASKED: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' })), RealWorker = globalThis.Worker;
let world: Worker | undefined, showParts = false;
globalThis.Worker = class extends RealWorker { constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); world = this; } };

const lit = new Map<Piece<never>, number>(), marks = new Graphics(), SHOWN = 900;
/** The drawing keeps to the time of the game, also when it runs fast. */
let times = 1; const animate = MapView.prototype.animate;
MapView.prototype.animate = function (this: MapView, seconds: number) { animate.call(this, seconds * times); };
/** Tells the scripts that film and photograph this page where people lay a road, and lets them look there. */
const works = RoadCrew.prototype.work;
RoadCrew.prototype.work = function (this: RoadCrew, line, front, ...more) { works.call(this, line, front, ...more); Object.assign(globalThis, { FRONT: { ...beside(line, front.at, 0), done: front.at / line.length, cut: front.cut, when: performance.now() } }); };
let parts = new Set<Piece<never>>(), last = 0;
const follow = MapView.prototype.follow;
MapView.prototype.follow = function (this: MapView, camera: Camera) {
  follow.call(this, camera); Object.assign(globalThis, { CAMERA: camera }); const now = performance.now(); marks.clear(); if (marks.parent !== this.root) this.root.addChild(marks);
  for (const [piece, since] of lit) {
    const left = 1 - (now - since) / SHOWN; if (left <= 0) { lit.delete(piece); continue; } if (!showParts) continue;
    const a = camera.toScreen(piece.left, piece.top), b = camera.toScreen(piece.right, piece.bottom);
    marks.rect(a.x, a.y, b.x - a.x, b.y - a.y).fill({ color: 0xffd34d, alpha: 0.16 * left }).stroke({ width: 2.5, color: 0xc27a00, alpha: left });
  }
};
// build.mjs lets the layers of the map call this for every part they draw again.
Object.assign(globalThis, {
  DREW(piece: Piece<never>) { const now = performance.now(); if (now - last > 400) parts = new Set(); last = now; parts.add(piece); lit.set(piece, now); Object.assign(globalThis, { parts: parts.size }); },
  fast(now: number) { times = now; world?.postMessage({ type: 'fast', fast: now }); },
  light(on: boolean) { showParts = on; },
  cut() { world?.postMessage({ type: 'cut' }); },
  /** Paving is not in the rules yet, so only the picture is told. See build.mjs. */
  pave() { Object.assign(globalThis, { PAVE: true, PAVING: true }); },
});
if (ASKED.includes('still')) Ticker.prototype.start = () => undefined;
void import('../../../../game/apps/client/src/main.ts');
