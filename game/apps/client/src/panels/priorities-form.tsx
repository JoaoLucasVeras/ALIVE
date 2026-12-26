import type { FocusArea, FocusLevel, Guidance } from '@alive/sim';
import { FOCUS_AREAS, FOCUS_LEVELS, MAX_HIGH_AREAS } from '@alive/sim';
import type { Advisor } from '../session/session-view.ts';
import type { Story } from '../session/story.ts';
import { GOAL_WORDS } from './story-words.ts';
import { FOCUS_NAMES, LEVEL_NAMES } from './words.ts';

/** What an advisor says below the priorities. */
export interface Advice {
  advisor: Advisor;
  text: string;
  /** Whether a choice was refused. */
  refused?: boolean;
}

export const FIRST_ADVICE: Advice = {
  advisor: 'Steward',
  text: 'We can do a little of everything, or put one or two things first.',
};

export const highAreas = (focus: Guidance['focus']): FocusArea[] =>
  FOCUS_AREAS.filter((area) => focus[area] === 'high');

interface Props {
  story: Story;
  onAdvice: (advice: Advice) => void;
}

/** What comes first: six areas, of which two can be High. */
export function PriorityChoices({ story, onAdvice }: Props) {
  const highs = highAreas(story.focus);
  const full = highs.length >= MAX_HIGH_AREAS;
  const set = (area: FocusArea, level: FocusLevel): void => {
    if (story.prefer(area, level)) {
      const { advisor, says } = GOAL_WORDS[area];
      return onAdvice({ advisor, text: says[level] });
    }
    const names = highs.map((high) => FOCUS_NAMES[high]).join(' and ');
    const text = `${names} are already High. Lower one first.`;
    onAdvice({ advisor: 'Steward', text, refused: true });
  };
  return (
    <>
      {FOCUS_AREAS.map((area) => (
        <fieldset key={area}>
          <legend>
            {FOCUS_NAMES[area]}
            <span>{GOAL_WORDS[area].covers}</span>
          </legend>
          <div class="three">
            {FOCUS_LEVELS.map((level) => (
              <label key={level} class={level === 'high' && full ? 'full' : undefined}>
                <input
                  type="radio"
                  name={`goal-${area}`}
                  value={level}
                  checked={story.focus[area] === level}
                  onChange={({ currentTarget }) => {
                    set(area, level);
                    // A refused choice goes back, whatever the browser has already drawn.
                    const now = story.focus[area];
                    if (now === level) return;
                    const row = currentTarget.closest('.three');
                    const before = row?.querySelector<HTMLInputElement>(`[value=${now}]`);
                    if (before) before.checked = true;
                  }}
                />
                {LEVEL_NAMES[level]}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </>
  );
}
