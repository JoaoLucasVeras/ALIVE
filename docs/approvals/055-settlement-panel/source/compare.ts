// The game's own panel on the days of the mockup. Run in Node it makes the days, in a page it draws them.
import { render } from 'preact'; import { h } from 'preact';
import { SettlementPanel } from '../../../../game/apps/client/src/panels/settlement-panel.tsx';
import type { GameState } from '../../../../game/apps/client/src/session/session-view.ts';
import { currentThemeName, shareWithStyles, THEMES } from '../../../../game/apps/client/src/theme.ts';
declare const DAYS: Record<string, { state: GameState; picked: number }>;
shareWithStyles(THEMES[currentThemeName()]);
Object.assign(globalThis, { show(name: string) { const { state, picked } = DAYS[name]!, place = document.getElementById('panels')!; render(null, place); render(h(SettlementPanel, { session: { subscribe: () => () => undefined, getState: () => state, region: () => ({}) as never, send: () => undefined }, picked, open: true, onLand: () => undefined }), place); } });
