import type { OrderKind } from '@alive/sim';
import { ORDER_SLOTS } from '@alive/sim';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { OrderOffer, SessionView } from '../session/session-view.ts';
import { understandOrder } from './understand-order.ts';
import { useGame } from './use-session.ts';

const LONGEST_ORDER = 120;
const SUGGESTIONS = 3;
const PROBLEMS = {
  nothing: 'Type an order first, or pick one of these:',
  war: 'War is not part of the game yet. Your advisors suggest these instead:',
  unclear: 'I am not sure what you want done. Try saying it another way, or pick one of these:',
};

interface Props {
  session: SessionView;
  onClose: () => void;
}

/** The player types an order or picks a suggestion, then confirms what was understood. */
export function OrderComposer({ session, onClose }: Props) {
  const offers = useGame(session, (game) => game.offers);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const [chosen, setChosen] = useState<OrderKind>();
  const offer = offers.find(({ order }) => order === chosen);

  const read = (text: string): void => {
    setTyped(text);
    const meaning = understandOrder(text);
    if (meaning === 'nothing' || meaning === 'war' || meaning === 'unclear') {
      return setProblem(PROBLEMS[meaning]);
    }
    const blocked = offers.find(({ order }) => order === meaning)?.blocked;
    setProblem(blocked ? `${blocked} You could try one of these:` : '');
    if (!blocked) setChosen(meaning);
  };
  const pick = (order: OrderKind): void => {
    setTyped('');
    setProblem('');
    setChosen(order);
  };

  const shared = { session, typed, onClose };
  return (
    <div class="panel decision composer" role="dialog" aria-label="Give an order">
      {offer ? (
        <Confirm {...shared} offer={offer} onChange={() => setChosen(undefined)} />
      ) : (
        <Ask {...shared} problem={problem} onRead={read} onPick={pick} />
      )}
    </div>
  );
}

interface AskProps extends Props {
  typed: string;
  problem: string;
  onRead: (text: string) => void;
  onPick: (order: OrderKind) => void;
}

function Ask({ session, typed, problem, onRead, onPick, onClose }: AskProps) {
  const { civ, offers } = useGame(session, (game) => ({ civ: game.civ, offers: game.offers }));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.select(), [problem]);
  const suggested = offers.filter(({ blocked }) => !blocked).slice(0, SUGGESTIONS);
  const hint =
    suggested.length > 0
      ? 'Or pick one your advisors suggest:'
      : 'Your advisors have nothing to suggest right now.';
  return (
    <>
      <div class="kicker">Game paused</div>
      <b>What should {civ} do?</b>
      <form
        class="say"
        onSubmit={(event) => {
          event.preventDefault();
          onRead(input.current?.value ?? '');
          input.current?.focus();
        }}
      >
        <input
          ref={input}
          aria-label="Your order"
          autocomplete="off"
          maxLength={LONGEST_ORDER}
          placeholder="Type an order in your own words"
          defaultValue={typed}
        />
        <button class="btn main">Next</button>
      </form>
      <div class={`note ${problem ? 'warn' : ''}`} role="status">
        {problem || hint}
      </div>
      <div class="opts">
        {suggested.map(({ order, title, advisor, why }) => (
          <button key={order} class="opt" onClick={() => onPick(order)}>
            {title}
            <small>
              {advisor}: {why}
            </small>
          </button>
        ))}
      </div>
      <div class="acts">
        <button class="btn" onClick={onClose}>
          Back to the game
        </button>
      </div>
    </>
  );
}

interface ConfirmProps extends Props {
  offer: OrderOffer;
  typed: string;
  onChange: () => void;
}

function Confirm({ offer, typed, session, onChange, onClose }: ConfirmProps) {
  const running = useGame(session, (game) => game.orders.length);
  const giveButton = useRef<HTMLButtonElement>(null);
  useEffect(() => giveButton.current?.focus(), []);
  const give = (): void => {
    session.send({ type: 'GiveOrder', order: offer.order });
    onClose();
  };
  return (
    <>
      <div class="kicker">Game paused · check the order</div>
      <b>{offer.title}</b>
      {typed && <div class="note">You said: “{typed}”</div>}
      <dl class="terms">
        <dt>Costs</dt>
        <dd>{offer.costs}</dd>
        <dt>Brings</dt>
        <dd>{offer.brings}</dd>
        <dt>Takes</dt>
        <dd>{offer.days} days</dd>
        <dt>Handled by</dt>
        <dd>{offer.advisor}</dd>
        <dt>Uses</dt>
        <dd>1 slot ({ORDER_SLOTS - running} free)</dd>
      </dl>
      <div class="acts">
        <button ref={giveButton} class="btn main" onClick={give}>
          Give this order
        </button>
        <button class="btn" onClick={onChange}>
          Change it
        </button>
        <button class="btn" onClick={onClose}>
          Never mind
        </button>
      </div>
    </>
  );
}
