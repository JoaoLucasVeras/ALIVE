// The game as it is, in one page. Only its thread comes from inside the page.
import { Ticker } from '../../../../game/node_modules/pixi.js/lib/index.mjs';
import { NATURE } from '../../../../game/apps/client/src/render/sprites/nature.ts';
import { WILD } from '../../../../game/apps/client/src/render/sprites/wild.ts';

declare const THREAD: string;
declare const ASKED: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
const RealWorker = globalThis.Worker;
globalThis.Worker = class extends RealWorker {
  constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); }
};

// For comparing with the mockup: without trees, hills and mountains, whose art changed after it.
if (ASKED.includes('bare')) for (const sprite of Object.values({ ...NATURE, ...WILD })) Object.assign(sprite, { draw: () => undefined });
// For comparing and for pictures: time passes only when `pass` is called, with this many seconds.
if (/bare|still/.test(ASKED)) {
  let now = performance.now(), ticker: Ticker | undefined;
  const add = Ticker.prototype.add;
  Ticker.prototype.start = () => undefined;
  Ticker.prototype.add = function (this: Ticker, ...given: Parameters<typeof add>) { ticker = this; return add.apply(this, given); } as typeof add;
  // After each picture the screens get a moment to show what changed, as they have between real pictures.
  Object.assign(globalThis, { async pass(seconds: number) { for (let i = 0; i < seconds * 20 && ticker; i++) { ticker.lastTime = now; ticker.update((now += 50)); await new Promise((ready) => setTimeout(ready)); } } });
}
void import('../../../../game/apps/client/src/main.ts');
