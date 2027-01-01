import type { LifeArea, LifeChoice } from '@alive/sim';
import type { WayChange } from '../session/session-view.ts';
import { ALSO, DOES } from './way-words.ts';

interface Props {
  area: LifeArea;
  choice: LifeChoice;
  change: WayChange;
}

/** What people will do after a change in the way of life, and when. */
export function WayAnswer({ area, choice, change }: Props) {
  const { now, daysLeft, of } = change;
  const does = DOES[area]?.[choice];
  if (!does) return null;
  if (now === 'settled') {
    return (
      <div class="answer">
        <b>✓ Settled in.</b> Your people live this way now.
      </div>
    );
  }
  const also = ALSO[area];
  return (
    <div class="answer">
      {also ? `${does} ${also}` : does}
      <div class="prog">
        <div style={{ width: `${((of - daysLeft) / of) * 100}%` }} />
      </div>
      <span>
        {now === 'waits'
          ? `Starts next morning, settles in over ${days(of)}`
          : `Settling in, ${days(daysLeft)} left`}
      </span>
    </div>
  );
}

const days = (n: number): string => (n === 1 ? '1 day' : `${n} days`);
