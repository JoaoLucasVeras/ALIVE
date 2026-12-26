// The game as it is, in one page. Only its thread comes from inside the page.
import { LiveSession } from '../../../../game/apps/client/src/session/live-session.ts';
import type { GameState } from '../../../../game/apps/client/src/session/session-view.ts';

declare const THREAD: string;
declare const ASKED: string;
const code = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
const RealWorker = globalThis.Worker;
globalThis.Worker = class extends RealWorker {
  constructor(_url: string | URL, set?: WorkerOptions) { super(code, { name: set?.name ?? '' }); }
};

/**
 * For trying what the world does not have yet: the stores and research of mockup 0.1's Bronze era.
 * The tools are used up, and come back when they are gone. Only the panels are told so. The world
 * itself does not change.
 */
if (ASKED.includes('later')) {
  const real = LiveSession.prototype.getState, made = new WeakMap<GameState, GameState>();
  const later = (game: GameState): GameState => {
    const { year, season, day } = game.date, days = (year - 1) * 60 + ['Spring', 'Summer', 'Autumn', 'Winter'].indexOf(season) * 15 + day - 1;
    const left = 18 - (days % 19), food = 412 + Math.round(30 * Math.sin(days / 5));
    return {
      ...game, era: 'Bronze era', date: { year: year + 13, season, day },
      stores: [
        { id: 'food', name: 'Food', amount: food, foodGroups: 2 },
        { id: 'wood', name: 'Wood', amount: 236 + 3 * (days % 40) },
        { id: 'stone', name: 'Stone', amount: 118 + (days % 60) },
        { id: 'bronze', name: 'Bronze', amount: 34 },
        { id: 'tin_ore', name: 'Tin', amount: 0 },
        { id: 'tools', name: 'Tools', amount: Math.ceil(left * 1.2), daysLeft: left },
      ],
      research: { technology: 'The wheel', percent: Math.min(100, 62 + days) },
    };
  };
  LiveSession.prototype.getState = function () { const game = real.call(this); let shown = made.get(game); if (!shown) made.set(game, (shown = later(game))); return shown; };
}
void import('../../../../game/apps/client/src/main.ts');
