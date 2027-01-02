// The game's own panels on the days of the approved mockup.
import { clearPanels, showPanels } from '../../../../game/apps/client/src/panels/app.tsx';
import { Selection } from '../../../../game/apps/client/src/session/selection.ts';
import type { GameState, LearningState, SessionView } from '../../../../game/apps/client/src/session/session-view.ts';
import { currentThemeName, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import days from '../mockup/days.json' with { type: 'json' };

const DAYS = { middle: 'ash-137', start: 'hill-71', dry: 'dry-115', all: 'ash-291' } as const, place = document.getElementById('panels')!, thousand = (n: number) => Math.round(n * 1000);
(globalThis as unknown as Record<string, unknown>).show = (day: keyof typeof DAYS) => {
  clearPanels(place); const { state, tried } = days[DAYS[day]], game = state as unknown as GameState;
  const learning = { ...tried, done: thousand(tried.done), perDay: thousand(tried.perDay), goods: Object.fromEntries(Object.entries(tried.goods).map(([id, { held, from }]) => [id, { held: thousand(held), from }])), people: game.settlements.reduce((sum, home) => sum + home.people, 0) } as unknown as LearningState;
  const now = { ...game, learning }, session: SessionView = { subscribe: () => () => {}, getState: () => now, region: () => undefined, send() {} };
  showPanels(place, { session, selection: new Selection(), map: { showOn() {}, goTo() {}, showRegion() {}, uncover() {}, level: () => 'Regional', setLevel() {}, onLevelChange() {} } });
  document.querySelector<HTMLElement>('.toTree')!.click();
};
shareWithStyles(THEMES[currentThemeName()]); document.documentElement.dataset.theme = currentThemeName();
