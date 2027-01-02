import type { FocusLevel } from '@alive/sim';
import { checkCommand, FOCUS_LEVELS } from '@alive/sim';
import { useState } from 'preact/hooks';
import type { SessionView } from '../session/session-view.ts';
import { useGame } from './use-session.ts';
import { LEVEL_NAMES } from './words.ts';

/** The Technology priority, the same one as in the guidance panel. */
export function TreePriority({ session }: { session: SessionView }) {
  const guidance = useGame(session, (game) => game.guidance);
  const [full, setFull] = useState(false);
  const now = guidance.focus.technology;
  const set = (level: FocusLevel): void => {
    const command = { type: 'SetFocus', area: 'technology', level } as const;
    const refused = checkCommand(command, guidance) !== undefined;
    setFull(refused);
    if (!refused && level !== now) session.send(command);
  };
  return (
    <div class="priority">
      <span role="status">{full ? 'Two areas are already High' : 'Technology priority'}</span>
      <div class="seg" role="group" aria-label="Technology priority">
        {FOCUS_LEVELS.map((level) => (
          <button
            key={level}
            class={level === now ? 'on' : ''}
            aria-pressed={level === now}
            onClick={() => set(level)}
          >
            {LEVEL_NAMES[level]}
          </button>
        ))}
      </div>
    </div>
  );
}
