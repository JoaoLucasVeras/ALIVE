import type { LifeChoice } from '@alive/sim';
import { LIFE_AREAS } from '@alive/sim';
import type { SessionView } from '../session/session-view.ts';
import { useGame } from './use-session.ts';
import { LIFE } from './words.ts';

export function WayOfLife({ session }: { session: SessionView }) {
  const wayOfLife = useGame(session, (game) => game.guidance.wayOfLife);
  return (
    <div>
      <h3>Way of life</h3>
      {LIFE_AREAS.map((area) => {
        const { name, choices } = LIFE[area];
        const chosen = wayOfLife[area];
        const [, gives, costs] = choices[chosen];
        return (
          <div key={area} class="lifeRow">
            <label for={`life-${area}`}>{name}</label>
            <select
              id={`life-${area}`}
              title={`Gives: ${gives}. Costs: ${costs}.`}
              value={String(chosen)}
              onChange={({ currentTarget }) => {
                const choice = Number(currentTarget.value) as LifeChoice;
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
        );
      })}
    </div>
  );
}
