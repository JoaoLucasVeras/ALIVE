import type { SessionView } from '../session/session-view.ts';
import { FocusPriorities } from './focus-priorities.tsx';
import { OrderList } from './order-list.tsx';
import { WayOfLife } from './way-of-life.tsx';

interface Props {
  session: SessionView;
  open: boolean;
  onGiveOrder: () => void;
}

export function GuidancePanel({ session, open, onGiveOrder }: Props) {
  return (
    <div
      id="guidance"
      class={`panel left ${open ? 'open' : ''}`}
      role="region"
      aria-label="Guidance"
    >
      <h2>Guidance</h2>
      <OrderList session={session} onGiveOrder={onGiveOrder} />
      <FocusPriorities session={session} />
      <WayOfLife session={session} />
    </div>
  );
}
