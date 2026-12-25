// The game as it is, in one page. Only its thread comes from inside the page.
import type { PlayerView } from '../../../../game/apps/client/src/session/player-view.ts';

declare const THREAD: string;
declare const ASKED: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
const RealWorker = globalThis.Worker;

/**
 * For trying what the game cannot do yet: two more camps of your own, a neighbour with claims, and
 * a forest that is half cut. Only the screen is told so. The world itself does not change.
 */
function madeUp(view: PlayerView): PlayerView {
  const home = view.settlements[0], at = home?.regions[0] ?? 0;
  if (!home) return view;
  const row = Math.floor(at / view.size.cols), far = (id: number) => { const r = Math.floor(id / view.size.cols), c = id % view.size.cols, x = c + (r & 1) / 2 - (at % view.size.cols) - (row & 1) / 2; return Math.round(Math.abs(x) + Math.abs(r - row) / 2); };
  const land = view.regions.flatMap((r) => (r?.now && !r.land.mix[0]?.terrain.match(/sea|lake/) && r.land.id !== at ? [r.land.id] : [])).sort((a, b) => far(b) - far(a) || a - b);
  const east = land.filter((id) => (id % view.size.cols) > at % view.size.cols), west = land.filter((id) => (id % view.size.cols) < at % view.size.cols);
  const camps = [west[0], land.find((id) => id !== west[0] && !east.slice(0, 3).includes(id))].filter((id) => id !== undefined);
  const rival = east.slice(0, 2), shared = east[2];
  const claim = (civ: number, strength: number) => ({ civ, strength: strength * 1000 });
  const regions = view.regions.map((r) => {
    if (!r?.now) return r;
    const { id } = r.land, now = { ...r.now, deposits: r.now.deposits.map((d) => (far(id) === 1 ? { ...d, left: Math.round(d.size * (0.25 + 0.2 * (d.id % 3))) } : d)) };
    if (id === at) Object.assign(now, { claims: [claim(0, 40)] });
    if (camps.includes(id)) Object.assign(now, { owner: 0, claims: [claim(0, 12)] });
    if (rival.includes(id)) Object.assign(now, { owner: 1, claims: [claim(1, 25)] });
    if (id === shared) Object.assign(now, { owner: 1, claims: [claim(0, 9), claim(1, 15)] });
    return { ...r, now };
  }) as PlayerView['regions'];
  const more = camps.map((id, i) => ({ ...home, id: 50 + i, name: ['Reedbank', 'Stonehollow'][i] ?? '', regions: [id], people: 14000 - 3000 * i })) as PlayerView['settlements'];
  return { ...view, regions, settlements: [home, ...more] };
}

globalThis.Worker = class extends RealWorker {
  constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); }
  // @ts-expect-error The browser's own type has a field here, not a setter.
  set onmessage(hear: ((event: MessageEvent) => void) | null) {
    super.onmessage = hear && ((event: MessageEvent) => hear(event.data.type === 'ready' && ASKED.includes('madeup') ? ({ data: { ...event.data, view: madeUp(event.data.view) } } as MessageEvent) : event));
  }
};
void import('../../../../game/apps/client/src/main.ts');
