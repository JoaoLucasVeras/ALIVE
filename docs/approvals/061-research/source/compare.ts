// The game's own panel, told what the mockup's advisors say on each of its days. Only compare.mjs uses it.
import { h, render } from 'preact';
import { AdvisorsFeed } from '../../../../game/apps/client/src/panels/advisors-feed.tsx';
import type { GameState, Message } from '../../../../game/apps/client/src/session/session-view.ts';
import { THEMES } from '../../../../game/apps/client/src/theme.ts';
import type { News } from '../mockup/panel.ts';
import { DAYS } from '../../058-advisors/mockup/states.ts';

const theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', panels = document.getElementById('panels')!; document.documentElement.dataset.theme = theme;
for (const [key, colour] of Object.entries(THEMES[theme])) document.documentElement.style.setProperty(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, colour);
Object.assign(globalThis, { show(name: string) {
  const { shown } = DAYS[name]!, message = ({ place, ...news }: News, id: number): Message => ({ id, ...news, ...(place && { place: { name: place, settlement: 0, region: 0 } }) });
  const game = { messages: [...shown.urgent, ...shown.feed].map(message), advisors: shown.status } as unknown as GameState;
  render(null, panels); render(h(AdvisorsFeed, { session: { getState: () => game, subscribe: () => () => undefined, region: () => undefined, send: () => undefined }, onPlace: () => undefined }), panels);
} });
