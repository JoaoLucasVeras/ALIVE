import { ORDER_SLOTS } from '@alive/sim';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { RunningOrder, SessionView } from '../session/session-view.ts';
import { ADVISOR_COLOURS } from './advisor-colours.ts';
import { useGame } from './use-session.ts';

interface Props {
  session: SessionView;
  onGiveOrder: () => void;
}

export function OrderList({ session, onGiveOrder }: Props) {
  const orders = useGame(session, (game) => game.orders);
  const canOrder = useGame(session, (game) => game.offers.length > 0);
  const free = ORDER_SLOTS - orders.length;
  const giveButton = useRef<HTMLButtonElement>(null);
  const cancel = (id: number): void => {
    session.send({ type: 'CancelOrder', id });
    requestAnimationFrame(() => giveButton.current?.focus());
  };
  return (
    <>
      <h3 style="margin-top:4px">
        Your orders{' '}
        <span style="text-transform:none;letter-spacing:0">
          · {orders.length} of {ORDER_SLOTS} in use
        </span>
      </h3>
      <div>
        {orders.map((order) => (
          <Order key={order.id} order={order} onCancel={() => cancel(order.id)} />
        ))}
        {!canOrder && orders.length === 0 ? (
          <div class="note">Your people cannot take orders yet. That comes in a later version.</div>
        ) : free > 0 ? (
          <button id="giveOrder" ref={giveButton} class="slot" onClick={onGiveOrder}>
            + Give an order
          </button>
        ) : (
          <div class="note">
            All {ORDER_SLOTS} slots are in use. Wait for one to finish, or cancel one.
          </div>
        )}
        {Array.from({ length: canOrder ? Math.max(0, free - 1) : 0 }, (_, i) => (
          <div key={`free-${i}`} class="slot">
            Free slot
          </div>
        ))}
      </div>
    </>
  );
}

function Order({ order, onCancel }: { order: RunningOrder; onCancel: () => void }) {
  const { title, advisor, step, daysLeft, progress, done } = order;
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) keep.current?.focus();
  }, [asking]);
  return (
    <div class={`order ${done ? 'done' : ''}`}>
      <div class="row">
        <i style={{ background: ADVISOR_COLOURS[advisor] }} />
        <b>{title}</b>
        {!done && !asking && (
          <button class="x" aria-label={`Cancel: ${title}`} onClick={() => setAsking(true)}>
            ×
          </button>
        )}
      </div>
      {done && <div class="note">Done. This slot is opening up.</div>}
      {!done && asking && (
        <div class="ask">
          <button class="btn" onClick={onCancel}>
            Cancel order
          </button>
          <button class="btn" ref={keep} onClick={() => setAsking(false)}>
            Keep it
          </button>
        </div>
      )}
      {!done && !asking && (
        <>
          <div class="note">
            {step} · {daysLeft} day{daysLeft > 1 ? 's' : ''}
          </div>
          <div class="prog">
            <div style={{ width: `${progress * 100}%` }} />
          </div>
        </>
      )}
    </div>
  );
}
