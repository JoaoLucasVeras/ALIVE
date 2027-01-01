// The guidance panel as it would answer a change. It is the look to approve; the game's own panel is built after that.
import { FOCUS_AREAS, FOCUS_LEVELS, LIFE_AREAS } from '../../../../game/packages/sim/src/index.ts';
import type { FocusArea, Guidance, LifeArea } from '../../../../game/packages/sim/src/index.ts';
import type { Habits } from '../../../../game/packages/sim/src/ai/way-of-life.ts';
import { FOCUS_NAMES, LEVEL_NAMES, LIFE } from '../../../../game/apps/client/src/panels/words.ts';

/** What each working choice makes people do, as the rules have it (docs/AI_DESIGN.md, section 6). */
export const DOES: Partial<Record<LifeArea, readonly [string, string, string]>> = {
  work: ['Whoever has no pressing work will gather food.', 'Whoever has no pressing work will split up: half gather food, half build, craft and fetch wood and stone.', 'Whoever has no pressing work will build, craft and fetch wood and stone.'],
  food: ['Your people will try to keep food for 15 days.', 'Your people will try to keep food for 8 days.', 'Your people will try to keep food for 4 days.'],
  land: ['Your people will cut no more wood than grows back.', 'Your people will cut at most twice the wood that grows back.', 'Your people will cut as much wood as they want.'],
};
/** Said below it, as the rule is there but a small people does not reach it. */
const ALSO: Partial<Record<LifeArea, string>> = { land: 'They need little wood now, so you may not see a change yet.' };

export interface Shown { guidance: Pick<Guidance, 'focus' | 'wayOfLife'>; habits: Habits; /** Areas whose new way has just settled in. */ settled: ReadonlySet<LifeArea>; /** Priorities that count already. */ counts: ReadonlySet<FocusArea>; /** The last thing said below the priorities. */ said?: 'full' | FocusArea | undefined }

const SEASON = 15, LATER = '<small class="later">Counts later</small>';
const days = (n: number): string => (n === 1 ? '1 day' : `${n} days`);

function answer(area: LifeArea, { guidance, habits, settled }: Shown): string {
  const does = DOES[area], choice = guidance.wayOfLife[area], habit = habits[area]; if (!does) return '';
  const waits = habit.toward !== choice; if (!waits && habit.days === 0) return settled.has(area) ? '<div class="answer"><b>✓ Settled in.</b> Your people live this way now.</div>' : '';
  const left = waits ? SEASON : habit.days, also = ALSO[area];
  return `<div class="answer">${does[choice]}${also ? ` ${also}` : ''}<div class="prog"><div style="width:${((SEASON - left) / SEASON) * 100}%"></div></div><span>${waits ? `Starts next morning, settles in over ${days(SEASON)}` : `Settling in, ${days(left)} left`}</span></div>`;
}
function life(shown: Shown): string {
  return LIFE_AREAS.map((area) => { const { name, choices } = LIFE[area], chosen = shown.guidance.wayOfLife[area], [, gives, costs] = choices[chosen];
    return `<div class="lifeRow"><label for="life-${area}">${name}${DOES[area] ? '' : LATER}</label><select id="life-${area}" data-life="${area}" title="Gives: ${gives}. Costs: ${costs}.">${choices.map(([title], i) => `<option value="${i}" ${i === chosen ? 'selected' : ''}>${title}</option>`).join('')}</select></div>${answer(area, shown)}`; }).join('');
}
function priorities({ guidance: { focus }, counts, said }: Shown): string {
  const none = counts.size === 0, rows = FOCUS_AREAS.map((area) => `<span>${FOCUS_NAMES[area]}${none || counts.has(area) ? '' : LATER}</span><div class="seg" role="group" aria-label="${FOCUS_NAMES[area]} focus">${FOCUS_LEVELS.map((level) => `<button data-focus="${area}" data-level="${level}" class="${focus[area] === level ? 'on' : ''}" aria-pressed="${focus[area] === level}">${LEVEL_NAMES[level]}</button>`).join('')}</div>`).join('');
  const note = said === 'full' ? 'Two areas are already High. Lower one first.' : said ? `${FOCUS_NAMES[said]} is now ${LEVEL_NAMES[focus[said]]}. ${counts.has(said) ? 'Your people plan with it from the next morning.' : 'Your people will follow it once that part of the game is built.'}` : none ? 'You can set these now. Your people will follow each one once its part of the game is built. Up to two can be High.' : 'Up to two areas can be High.';
  return `<h3>Focus priorities${none ? LATER : ''}</h3><div class="focus">${rows}</div><div class="note ${said === 'full' ? 'warn' : ''}" role="status">${note}</div>`;
}
export const panel = (shown: Shown): string => `<h2>Guidance</h2><h3 style="margin-top:4px">Your orders <span style="text-transform:none;letter-spacing:0">· 0 of 3 in use</span></h3><div class="note">Your people cannot take orders yet. That comes in a later version.</div><div>${priorities(shown)}</div><div><h3>Way of life</h3>${life(shown)}</div>`;
