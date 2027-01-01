// The advisors' panel as it would speak. It is the look to approve; the game's own panel is built after that.
import { ADVISOR_COLOURS } from '../../../../game/apps/client/src/panels/advisor-colours.ts';
import type { Advisor } from '../../../../game/apps/client/src/session/session-view.ts';

export type Level = 'note' | 'warning' | 'urgent';
/** `place` is where a click leads. News about no place leads nowhere. `over` is for an urgent message whose danger is past. */
export interface News { advisor: Advisor; level: Level; text: string; when: string; place?: string; over?: boolean }
/** What an advisor says about its work now. One that `waits` has no work yet. */
export interface Status { text: string; waits?: boolean }
export interface Shown { urgent: News[]; feed: News[]; status: Record<Advisor, Status>; open: boolean }

const ADVISORS: readonly Advisor[] = ['Steward', 'Pathfinder', 'Scholar', 'Envoy'];
const face = (advisor: Advisor, small = ''): string => `<span class="av ${small}" style="background:${ADVISOR_COLOURS[advisor]}" aria-hidden="true">${advisor[0]}</span>`;
const PIN = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M6 1a3.4 3.4 0 0 1 3.4 3.4C9.4 7 6 11 6 11S2.6 7 2.6 4.4A3.4 3.4 0 0 1 6 1Zm0 2.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z" fill="currentColor" fill-rule="evenodd"/></svg>';

function row({ advisor, level, text, when, place, over }: News, now = false): string {
  const word = level === 'note' ? '' : `<em>${level === 'warning' ? 'Warning' : over ? 'Over' : 'Urgent'}</em>`;
  const inside = `${face(advisor)}<span class="text"><span class="who"><b>${advisor}</b>${word}<small>${when}${place ? ` · <i>${PIN}${place}</i>` : ''}</small></span><span>${text}</span></span>`, kind = `msg ${over ? 'past' : level === 'note' ? 'plain' : level} ${now ? 'now' : ''}`;
  return place ? `<button class="${kind}" data-place title="Show ${place} on the map">${inside}</button>` : `<div class="${kind}">${inside}</div>`;
}
export function panel({ urgent, feed, status, open }: Shown): string {
  const lines = ADVISORS.map((advisor) => `<div class="${status[advisor].waits ? 'waits' : ''}">${face(advisor, 'small')}<b>${advisor}</b><span>${status[advisor].text}</span></div>`).join('');
  return `<div class="head"><h2>Advisors</h2><button id="fold" aria-expanded="${open}" aria-controls="lines">${open ? 'Hide status' : 'Show status'}</button></div>
<div id="urgent" role="alert">${urgent.map((news) => row(news, true)).join('')}</div>
<div id="lines" ${open ? '' : 'hidden'}>${lines}</div>
<div class="feed" role="log" aria-label="What your advisors say" tabindex="0">${feed.map((news) => row(news)).join('') || '<div class="note">No news yet.</div>'}</div>`;
}
