import type { Advisor } from '../session/session-view.ts';

export const ADVISOR_COLOURS: Readonly<Record<Advisor, string>> = {
  Steward: 'var(--accent)',
  Pathfinder: '#3f8fc4',
  Scholar: 'var(--rival2)',
  Envoy: 'var(--rival)',
};
