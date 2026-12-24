// The game as it is, in one page. Only two things are added: its thread comes from inside the page,
// and every drawing of a panel is counted.
import { options } from '../../../../game/node_modules/preact/dist/preact.mjs';

declare const THREAD: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
const RealWorker = globalThis.Worker;
globalThis.Worker = class extends RealWorker {
  constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); }
};
const drawn: Record<string, number> = {};
const hooks = options as unknown as { __r?: (node: { type: unknown }) => void }, before = hooks.__r;
hooks.__r = (node) => {
  if (typeof node.type === 'function') drawn[node.type.name] = (drawn[node.type.name] ?? 0) + 1;
  before?.(node);
};
Object.assign(globalThis, { drawn });
void import('../../../../game/apps/client/src/main.ts');
