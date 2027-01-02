import type { LearningState, ResearchState, StoreState } from '../session/session-view.ts';
import { technologyName } from '../session/tree-words.ts';
import type { Box } from './box-row.tsx';
import { Gain } from './gain.tsx';

/** A store that is empty within this many days is a warning: one season, as for the advisors. */
export const WARN_DAYS = 15;

/** The colours of the mockup. Whatever it does not show is grey, like its tin. */
const COLOURS: Readonly<Record<string, string>> = {
  food: 'var(--field)',
  wood: 'var(--tree)',
  stone: 'var(--mountain)',
  bronze: 'var(--roof)',
  tools: 'var(--warn)',
};
const FOOD_GROUPS = [1, 2, 3];

export function storeBox({ id, name, amount, daysLeft, foodGroups, gained }: StoreState): Box {
  const warning = daysLeft !== undefined && daysLeft <= WARN_DAYS;
  const days = daysLeft === 1 ? '1 day' : `${daysLeft} days`;
  const why = daysLeft === 0 ? `${name}: none left` : `${name}: runs out in ${days}`;
  const eaten = `${name}: ${foodGroups} of 3 food groups (staples, protein, extras)`;
  const title = warning ? why : foodGroups === undefined ? undefined : eaten;
  return {
    id,
    colour: COLOURS[id] ?? 'var(--muted)',
    warning,
    ...(title !== undefined && { title }),
    content: (
      <>
        <span>
          {`${name} ${amount.toLocaleString('en')}`}
          <Gain amount={gained} />
        </span>
        {foodGroups !== undefined && (
          <span class="diet" aria-hidden="true">
            {FOOD_GROUPS.map((group) => (
              <em key={group} class={group > foodGroups ? 'off' : ''} />
            ))}
          </span>
        )}
        {warning && <small>{daysLeft === 0 ? 'none left' : days}</small>}
      </>
    ),
  };
}

/** What people are learning, or will learn next. Always there, as it opens the technology tree. */
export function researchBox(
  research: ResearchState | undefined,
  learning: LearningState | undefined,
  tree?: { open: boolean; toggle: () => void },
): Box[] {
  if (!research && !learning) return [];
  const next = learning?.next ?? learning?.line[0];
  const waits = next === undefined ? 'all learned' : `${technologyName(next)} next`;
  const about = research
    ? `Your people are learning ${research.technology}: ${research.percent}% done`
    : 'Your people are not learning anything now';
  return [
    {
      id: 'research',
      colour: 'var(--rival2)',
      title: tree ? `${about}. Opens the technology tree` : about,
      content: research ? (
        <span>
          {`Research: ${research.technology} `}
          <small>{research.percent}%</small>
        </span>
      ) : (
        <span>{`Research: ${waits}`}</span>
      ),
      ...(tree && learning && { opens: { ...tree, name: 'toTree' } }),
    },
  ];
}
