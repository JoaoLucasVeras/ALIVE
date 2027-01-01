import type { LifeArea, LifeChoice } from '@alive/sim';
import { LIFE_AREAS } from '@alive/sim';
import { Fragment } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { SessionView } from '../session/session-view.ts';
import { CountsLater } from './counts-later.tsx';
import { useGame } from './use-session.ts';
import { WayAnswer } from './way-answer.tsx';
import { LIFE } from './words.ts';

export function WayOfLife({ session }: { session: SessionView }) {
  const { wayOfLife, followed, changes } = useGame(session, (game) => ({
    wayOfLife: game.guidance.wayOfLife,
    followed: game.followed.life,
    changes: game.wayChanges,
  }));
  const place = useRef<HTMLDivElement>(null);
  /** The area the player has just changed, until its answer is there. */
  const asked = useRef<LifeArea | undefined>(undefined);
  useLayoutEffect(() => {
    if (!asked.current || !changes[asked.current]) return;
    const row = place.current?.querySelector(`#life-${asked.current}`)?.parentElement;
    asked.current = undefined;
    if (row?.nextElementSibling) showAnswer(row.nextElementSibling);
  }, [changes]);
  return (
    <div ref={place}>
      <h3>Way of life</h3>
      {LIFE_AREAS.map((area) => {
        const { name, choices } = LIFE[area];
        const chosen = wayOfLife[area];
        const [, gives, costs] = choices[chosen];
        const change = followed.includes(area) ? changes[area] : undefined;
        return (
          <Fragment key={area}>
            <div class="lifeRow">
              <label for={`life-${area}`}>
                {name}
                {!followed.includes(area) && <CountsLater />}
              </label>
              <select
                id={`life-${area}`}
                title={`Gives: ${gives}. Costs: ${costs}.`}
                value={String(chosen)}
                onChange={({ currentTarget }) => {
                  const choice = Number(currentTarget.value) as LifeChoice;
                  asked.current = area;
                  session.send({ type: 'SetWayOfLife', area, choice });
                }}
              >
                {choices.map(([title], i) => (
                  <option key={title} value={String(i)}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
            {change && <WayAnswer area={area} choice={chosen} change={change} />}
          </Fragment>
        );
      })}
    </div>
  );
}

/** Room for the faded lower edge of the panel. */
const EDGE = 30;

/** Scrolls the panel when the answer is below its edge. */
function showAnswer(answer: Element): void {
  const panel = answer.closest('.panel');
  if (!panel) return;
  const below = answer.getBoundingClientRect().bottom + EDGE - panel.getBoundingClientRect().bottom;
  if (below > 0) panel.scrollTop += below;
}
