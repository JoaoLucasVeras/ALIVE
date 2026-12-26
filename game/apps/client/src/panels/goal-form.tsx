import type { Goals, WayToWin } from '@alive/sim';
import {
  GAME_LENGTHS,
  GOAL_SIZES,
  LENGTH_GOALS,
  lengthOf,
  resizeGoal,
  turnWay,
  WAYS_TO_WIN,
} from '@alive/sim';
import { Name, Pick, Stepper, Switch } from './setup-controls.tsx';
import { LENGTH_WORDS, WAY_WORDS } from './setup-words.ts';
import { WayIcon } from './way-icon.tsx';

interface Props {
  goals: Goals;
  open: boolean;
  /** `refused` is true when the player tried to turn the last way off. */
  onChange: (goals: Goals, refused: boolean) => void;
}

/** The second screen's choices: what a people must reach to win. */
export function GoalChoices({ goals, open, onChange }: Props) {
  const length = lengthOf(goals);
  const change = (next: Goals): void => onChange(next, false);
  return (
    <>
      <fieldset class={open ? undefined : 'later'}>
        <legend>
          <Name open={open}>Length</Name>
        </legend>
        <Pick
          name="length"
          options={GAME_LENGTHS.map((value) => ({ value, label: LENGTH_WORDS[value][0], open }))}
          picked={open ? length : undefined}
          onPick={(value) => change({ ...goals, ...LENGTH_GOALS[value] })}
        />
        {open && (
          <div class="fx" aria-live="polite">
            {length ? LENGTH_WORDS[length][1] : 'Your own numbers'}
          </div>
        )}
      </fieldset>
      <div class="ways" role="group" aria-label="Ways to win">
        {WAYS_TO_WIN.map((way) => (
          <Way
            key={way}
            way={way}
            goals={goals}
            open={open}
            onTurn={() => {
              const next = turnWay(goals, way);
              onChange(next, next === goals);
            }}
            onChange={change}
          />
        ))}
      </div>
      <div class={`one ${open ? '' : 'later'}`}>
        <div class="txt">
          <b>
            <Name open={open}>Rivals can win too</Name>
          </b>
          {goals.rivalsWin
            ? 'You are warned a year before one does'
            : 'The game waits until you reach a goal'}
        </div>
        <Switch
          name="rivalsWin"
          label="Rivals can win too"
          on={open && goals.rivalsWin}
          open={open}
          onTurn={() => change({ ...goals, rivalsWin: !goals.rivalsWin })}
        />
      </div>
    </>
  );
}

interface WayProps {
  way: WayToWin;
  goals: Goals;
  open: boolean;
  onTurn: () => void;
  onChange: (goals: Goals) => void;
}

function Way({ way, goals, open, onTurn, onChange }: WayProps) {
  const { name, says, size } = WAY_WORDS[way];
  const on = open && goals.on[way];
  const sizes: readonly unknown[] = size ? GOAL_SIZES[size.goal] : [];
  return (
    <div class={`one ${open ? (on ? '' : 'off') : 'later'}`}>
      <Switch name={`way-${way}`} label={name} on={on} open={open} onTurn={onTurn} />
      <WayIcon way={way} />
      <div class="txt">
        <b>
          <Name open={open}>{name}</Name>
        </b>
        {says(goals)}
      </div>
      {size && on && (
        <Stepper
          label={size.label}
          shown={size.shown(goals)}
          smallest={goals[size.goal] === sizes[0]}
          largest={goals[size.goal] === sizes.at(-1)}
          onStep={(by) => onChange(resizeGoal(goals, size.goal, by))}
        />
      )}
    </div>
  );
}

/** What the Envoy says about the goals. */
export function goalAdvice(goals: Goals, open: boolean, refused: boolean): string {
  if (!open) return 'Winning comes later. For now your world goes on for as long as you like.';
  if (refused) return 'One way to win has to stay on.';
  const [first, ...more] = WAYS_TO_WIN.filter((way) => goals.on[way]);
  if (first && more.length === 0) {
    return `${WAY_WORDS[first].name} is the only way to win this game.`;
  }
  const rival = goals.rivalsWin ? ' So does a rival who gets there first.' : '';
  return `Reach any one of these ${more.length + 1} goals and you win.${rival}`;
}
