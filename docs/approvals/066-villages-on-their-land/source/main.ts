// The whole game as it is, in one page. Its thread comes from inside the page.
import type { Camera } from '../../../../game/apps/client/src/render/camera.ts';
import { MapView } from '../../../../game/apps/client/src/render/map-view.ts';

declare const THREAD: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' })), RealWorker = globalThis.Worker;
let world: Worker | undefined, times = 1;
globalThis.Worker = class extends RealWorker { constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); world = this; this.addEventListener('message', ({ data }) => { const home = (data.view?.settlements ?? data.changes?.settlements?.changed)?.[0]; if (home) parent.postMessage({ home }, '*'); const people = data.view?.civilisation ?? data.changes?.civilisation; if (people?.technologies) parent.postMessage({ known: people.technologies, learning: people.research }, '*'); }); } };
/** The drawing keeps to the time of the game, also when it runs fast. */
const animate = MapView.prototype.animate, follow = MapView.prototype.follow;
MapView.prototype.animate = function (this: MapView, seconds: number) { animate.call(this, seconds * times); };
/** For the scripts that film and photograph this page. */
MapView.prototype.follow = function (this: MapView, camera: Camera) { follow.call(this, camera); Object.assign(globalThis, { CAMERA: camera, MAP: this }); };
Object.assign(globalThis, { famine() { world?.postMessage({ type: 'famine' }); }, fast(now: number) { times = now; world?.postMessage({ type: 'fast', fast: now }); } });
void import('../../../../game/apps/client/src/main.ts');
