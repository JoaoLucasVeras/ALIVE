// The whole game as it is, in one page. Its thread comes from inside the page.
import type { Camera } from "../../../../game/apps/client/src/render/camera.ts";
import { MapView } from "../../../../game/apps/client/src/render/map-view.ts";
import { ScoutsView } from "../../../../game/apps/client/src/render/scouts-view.ts";

declare const THREAD: string;
const code = URL.createObjectURL(
    new Blob([THREAD], { type: "text/javascript" }),
  ),
  RealWorker = globalThis.Worker;
let world: Worker | undefined,
  times = 1;
globalThis.Worker = class extends RealWorker {
  constructor(_url: string | URL, set?: WorkerOptions) {
    super(code, { name: set?.name ?? "" });
    world = this;
    this.addEventListener("message", (event) => {
      const { data } = event;
      if (data.type === "camps") {
        event.stopImmediatePropagation();
        parent.postMessage({ camps: data }, "*");
        return;
      }
      const home = (data.view?.settlements ??
        data.changes?.settlements?.changed)?.[0];
      if (home) parent.postMessage({ home }, "*");
    });
  }
};
/** The drawing keeps to the time of the game, also when it runs fast. */
const animate = MapView.prototype.animate,
  follow = MapView.prototype.follow;
MapView.prototype.animate = function (this: MapView, seconds: number) {
  animate.call(this, seconds * times);
};
/** The button "Follow them" and the scripts that photograph this page look at a point of the map. */
MapView.prototype.follow = function (this: MapView, camera: Camera) {
  follow.call(this, camera);
  Object.assign(globalThis, { CAMERA: camera });
  if (chased) camera.lookAt(chased.x, chased.y);
};
let chased: { x: number; y: number } | undefined,
  chasing = false;
const scoutAt = ScoutsView.prototype.animate;
ScoutsView.prototype.animate = function (
  this: ScoutsView,
  time: number,
  seconds: number,
  still?: boolean,
) {
  scoutAt.call(this, time, seconds, still);
  const group = this.places.length > 2 ? this.places : [];
  const at = group[Math.min(4, group.length - 1)];
  Object.assign(globalThis, { GROUP: at, HOW_MANY: group.length });
  chased = chasing ? at : undefined;
};
Object.assign(globalThis, {
  chase(on: boolean) {
    chasing = on;
  },
  fast(now: number) {
    times = now;
    world?.postMessage({ type: "fast", fast: now });
  },
});
void import("../../../../game/apps/client/src/main.ts");
