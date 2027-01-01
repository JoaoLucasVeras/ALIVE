// The game's own panels with the saves of the approved mockup.
import { clearPanels, showPanels } from '../../../../game/apps/client/src/panels/app.tsx';
import type { Saving } from '../../../../game/apps/client/src/panels/app.tsx';
import { showWelcomeBack } from '../../../../game/apps/client/src/panels/welcome-back.tsx';
import type { SaveInfo } from '../../../../game/apps/client/src/session/save-list.ts';
import { NO_ROOM } from '../../../../game/apps/client/src/session/save-store.ts';
import { Selection } from '../../../../game/apps/client/src/session/selection.ts';
import type { SessionView } from '../../../../game/apps/client/src/session/session-view.ts';
import { currentThemeName, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
import { BROKEN, SAVES, stateOf } from '../mockup/saves.ts';
import type { Save } from '../mockup/saves.ts';

// The mockup's afternoon.
const now = new Date(2026, 11, 32, 14, 5, 10).getTime(), times: Record<string, [number, number, number, number]> = { 'Today 14:04': [32, 14, 4, 0], 'Today 13:59': [32, 13, 59, 0], 'Today 13:58': [32, 13, 58, 0], 'Yesterday 21:40': [31, 21, 40, 0], 'Yesterday 21:39': [31, 21, 39, 0], '30 December 20:15': [30, 20, 15, 0], '29 December 19:02': [29, 19, 2, 0], '28 December 18:30': [28, 18, 30, 0] };
Date.now = () => now;
const info = (save: Save): SaveInfo => { const state = stateOf(save.day), [day, hour, minute, second] = times[save.at]!; return { id: save.id, game: save.game, course: 'a', ...(save.name && { name: save.name }), people: save.game, date: state.date, count: state.settlements[0]!.people, tick: 1, at: new Date(2026, 11, day, hour, minute, second).getTime(), size: Number.parseInt(save.size) * 1024, version: '0.3.0' }; };
const place = document.getElementById('panels')!, state = stateOf('ash470');
(globalThis as unknown as Record<string, unknown>).show = (view: string) => {
  clearPanels(place); const all = [...SAVES, ...(view === 'refused' ? BROKEN : [])], list = all.map(info);
  const shelf = { list, works: true, problem: ({ id }: SaveInfo) => all.find((save) => save.id === id)?.problem, subscribe: () => () => {}, look: () => Promise.resolve() } as unknown as Saving['shelf'], load = () => Promise.resolve();
  if (view === 'back') return showWelcomeBack(place, { saves: { shelf, load }, onNew() {} });
  const session: SessionView = { subscribe: () => () => {}, getState: () => (view === 'broke' ? { ...state, stopped: 'world.stores[0] is not a whole number' } : state), region: () => undefined, send() {} };
  const keeper = { game: 'Ashvale', last: list[0], problem: view === 'full' ? NO_ROOM : undefined, subscribe: () => () => {}, hold() {}, goOn() {} } as unknown as Saving['keeper'];
  showPanels(place, { session, selection: new Selection(), saving: { keeper, shelf, load }, map: { showOn() {}, goTo() {}, showRegion() {}, uncover() {}, level: () => 'Regional', setLevel() {}, onLevelChange() {} } });
  if (view === 'saves' || view === 'refused') document.querySelector<HTMLElement>('.toSaves')!.click();
};
shareWithStyles(THEMES[currentThemeName()]); document.documentElement.dataset.theme = currentThemeName();
