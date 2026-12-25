import type { FocusArea, FocusLevel } from '@alive/sim';
import { checkCommand, FOCUS_AREAS, FOCUS_LEVELS } from '@alive/sim';
import { Fragment } from 'preact';
import { useState } from 'preact/hooks';
import type { SessionView } from '../session/session-view.ts';
import { useGame } from './use-session.ts';
import { FOCUS_NAMES, LEVEL_NAMES } from './words.ts';

export function FocusPriorities({ session }: { session: SessionView }) {
  const guidance = useGame(session, (game) => game.guidance);
  const [refused, setRefused] = useState(false);
  const set = (area: FocusArea, level: FocusLevel): void => {
    const command = { type: 'SetFocus', area, level } as const;
    const refusal = checkCommand(command, guidance);
    setRefused(refusal !== undefined);
    if (!refusal && guidance.focus[area] !== level) session.send(command);
  };
  return (
    <div>
      <h3>Focus priorities</h3>
      <div class="focus">
        {FOCUS_AREAS.map((area) => (
          <Fragment key={area}>
            <span>{FOCUS_NAMES[area]}</span>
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
      <div class={`note ${refused ? 'warn' : ''}`} role="status">
        {refused ? 'Two areas are already High. Lower one first.' : 'Up to two areas can be High.'}
      </div>
    </div>
  );
}
