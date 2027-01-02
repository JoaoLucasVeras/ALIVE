import type { FocusArea, FocusLevel, Guidance } from '@alive/sim';
import { checkCommand, FOCUS_AREAS, FOCUS_LEVELS } from '@alive/sim';
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import type { SessionView } from '../session/session-view.ts';
import { CountsLater } from './counts-later.tsx';
import { useGame } from './use-session.ts';
import { FOCUS_DOES } from './way-words.ts';
import { FOCUS_NAMES, LEVEL_NAMES } from './words.ts';

export function FocusPriorities({ session }: { session: SessionView }) {
  const guidance = useGame(session, (game) => game.guidance);
  const followed = useGame(session, (game) => game.followed.focus);
  const none = followed.length === 0;
  /** What the line below answers: the area that was set, or that a third one cannot be High. */
  const [answer, setAnswer] = useState<FocusArea | 'full'>();
  const set = (area: FocusArea, level: FocusLevel): void => {
    const command = { type: 'SetFocus', area, level } as const;
    const refusal = checkCommand(command, guidance);
    if (refusal) return setAnswer('full');
    if (guidance.focus[area] === level) return;
    setAnswer(area);
    session.send(command);
  };
  return (
    <div>
      <h3>
        Focus priorities
        {none && <CountsLater />}
      </h3>
      <div class="focus">
        {FOCUS_AREAS.map((area) => (
          <Fragment key={area}>
            <span>
              {FOCUS_NAMES[area]}
              {!none && !followed.includes(area) && <CountsLater />}
            </span>
            <div class="seg" role="group" aria-label={`${FOCUS_NAMES[area]} focus`}>
              {FOCUS_LEVELS.map((level) => {
                const on = guidance.focus[area] === level;
                return (
                  <button
                    key={level}
                    class={on ? 'on' : ''}
                    aria-pressed={on}
                    onClick={() => set(area, level)}
                  >
                    {LEVEL_NAMES[level]}
                  </button>
                );
              })}
            </div>
          </Fragment>
        ))}
      </div>
      <div class={`note ${answer === 'full' ? 'warn' : ''}`} role="status">
        {wordsFor(answer, guidance.focus, followed)}
      </div>
    </div>
  );
}

function wordsFor(
  answer: FocusArea | 'full' | undefined,
  focus: Guidance['focus'],
  followed: readonly FocusArea[],
): string {
  if (answer === 'full') return 'Two areas are already High. Lower one first.';
  if (answer) {
    const then = followed.includes(answer)
      ? (FOCUS_DOES[answer]?.[focus[answer]] ?? 'Your people plan with it from the next morning.')
      : 'Your people will follow it once that part of the game is built.';
    return `${FOCUS_NAMES[answer]} is now ${LEVEL_NAMES[focus[answer]]}. ${then}`;
  }
  if (followed.length > 0) return 'Up to two areas can be High.';
  return 'You can set these now. Your people will follow each one once its part of the game is built. Up to two can be High.';
}
