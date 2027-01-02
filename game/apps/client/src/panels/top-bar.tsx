import type { Speed } from '@alive/sim';
import type { SessionView } from '../session/session-view.ts';
import { BoxRow } from './box-row.tsx';
import { researchBox, storeBox } from './store-box.tsx';
import { useGame } from './use-session.ts';

const SPEEDS: { speed: Speed; sign: string; name: string }[] = [
  { speed: 0, sign: '❚❚', name: 'Pause' },
  { speed: 1, sign: '1×', name: 'Normal speed' },
  { speed: 2, sign: '2×', name: 'Double speed' },
];

interface Props {
  session: SessionView;
  /** True while the order box or the saves keep the game still. */
  held: boolean;
  /** The technology tree, which the research box opens. */
  tree: { open: boolean; toggle: () => void };
  /** Left out for a game that cannot be saved. */
  onSaves?: (() => void) | undefined;
}

export function TopBar({ session, held, tree, onSaves }: Props) {
  const { civ, era, date, speed, people, stores, research, learning, stopped, deciding } = useGame(
    session,
    ({ settlements, ...game }) => ({
      civ: game.civ,
      era: game.era,
      date: game.date,
      speed: game.speed,
      people: settlements.reduce((sum, { people }) => sum + people, game.walking ?? 0),
      stores: game.stores,
      research: game.research,
      learning: game.learning,
      stopped: game.stopped !== undefined,
      deciding: game.decision !== undefined,
    }),
  );
  const waiting = held || deciding || stopped;
  const why = stopped ? 'The game has stopped' : 'The game waits for your answer';
  const boxes = [
    {
      id: 'people',
      colour: 'var(--accent)',
      content: `People ${people.toLocaleString('en')}`,
    },
    // First of all, as boxes at the end are the first to go when there is little room.
    ...researchBox(research, learning, tree),
    ...(stores ?? []).map(storeBox),
  ];
  return (
    <div class="panel top">
      <div class="civ">
        <div class="emblem" aria-hidden="true">
          {Array.from(civ)[0]?.toUpperCase()}
        </div>
        <div>
          <b title={civ}>{civ}</b>
          <span>Version 0.4 · prototype</span>
        </div>
      </div>
      <span class="era">{era}</span>
      <BoxRow boxes={boxes} />
      <div class="clock">
        <span class="date">{`Year ${date.year} · ${date.season} · day ${date.day}`}</span>
        <div class="seg" role="group" aria-label="Game speed">
          {SPEEDS.map((choice) => {
            const on = choice.speed === (waiting ? 0 : speed);
            return (
              <button
                key={choice.speed}
                class={on ? 'on' : ''}
                aria-label={choice.name}
                aria-pressed={on}
                disabled={waiting}
                title={waiting ? why : choice.name}
                onClick={() => session.send({ type: 'SetSpeed', speed: choice.speed })}
              >
                {choice.sign}
              </button>
            );
          })}
        </div>
        {onSaves && (
          <button
            class="btn toSaves"
            title="Save, load, or go back to an older save"
            onClick={onSaves}
          >
            Saves
          </button>
        )}
      </div>
    </div>
  );
}
