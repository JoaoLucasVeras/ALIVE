import type { Speed } from '@alive/sim';
import type { Good, SessionView } from '../session/session-view.ts';
import { Gain } from './gain.tsx';
import { useGame } from './use-session.ts';

const STORES: { good: Good; name: string; colour: string }[] = [
  { good: 'food', name: 'Food', colour: 'var(--field)' },
  { good: 'wood', name: 'Wood', colour: 'var(--tree)' },
  { good: 'stone', name: 'Stone', colour: 'var(--mountain)' },
];
const SPEEDS: { speed: Speed; sign: string; name: string }[] = [
  { speed: 0, sign: '❚❚', name: 'Pause' },
  { speed: 1, sign: '1×', name: 'Normal speed' },
  { speed: 2, sign: '2×', name: 'Double speed' },
];

/** `held` is true while the order box keeps the game still. */
export function TopBar({ session, held }: { session: SessionView; held: boolean }) {
  const { civ, era, date, speed, people, stores, gained, stopped, deciding } = useGame(
    session,
    ({ settlements, ...game }) => ({
      civ: game.civ,
      era: game.era,
      date: game.date,
      speed: game.speed,
      people: settlements.reduce((sum, { people }) => sum + people, 0),
      stores: settlements[0]?.stores,
      gained: settlements[0]?.gained,
      stopped: game.stopped !== undefined,
      deciding: game.decision !== undefined,
    }),
  );
  const waiting = held || deciding || stopped;
  const why = stopped ? 'The game has stopped' : 'The game waits for your answer';
  return (
    <div class="panel top">
      <div class="civ">
        <div class="emblem" aria-hidden="true">
          {Array.from(civ)[0]?.toUpperCase()}
        </div>
        <div>
          <b title={civ}>{civ}</b>
          <span>Version 0.2 · prototype</span>
        </div>
      </div>
      <span class="era">{era}</span>
      <div class="res" role="group" aria-label="People and stores">
        <div>
          <i style="background:var(--accent)" />
          People {people}
        </div>
        {stores &&
          STORES.map(({ good, name, colour }) => (
            <div key={good}>
              <i style={{ background: colour }} />
              <span>
                {name} {stores[good]}
                <Gain amount={gained?.[good]} />
              </span>
            </div>
          ))}
      </div>
      <div class="clock">
        <span class="date">
          Year {date.year} · {date.season} · day {date.day}
        </span>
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
      </div>
    </div>
  );
}
