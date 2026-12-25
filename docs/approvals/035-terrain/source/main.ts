// The game as it is, in one page. Only its thread comes from inside the page.
declare const THREAD: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
const RealWorker = globalThis.Worker;
globalThis.Worker = class extends RealWorker {
  constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); }
};
void import('../../../../game/apps/client/src/main.ts');
export {};
