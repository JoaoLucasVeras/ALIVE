// The game as it is, in one page. Only its thread comes from inside the page.
import { OPEN_NOW } from '../../../../game/apps/client/src/session/new-game.ts';

declare const THREAD: string;
declare const ASKED: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
const RealWorker = globalThis.Worker;
globalThis.Worker = class extends RealWorker {
  constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); }
};

/** The screens as they will be once version 0.11 can play every choice, to compare them with the mockup. */
if (ASKED.includes('later')) {
  Object.assign(OPEN_NOW, { sizes: ['small', 'medium', 'large', 'huge'], shapes: ['continent', 'continents', 'islands'], rivals: true, moods: true, changeSides: true, goals: true });
}
void import('../../../../game/apps/client/src/main.ts');
