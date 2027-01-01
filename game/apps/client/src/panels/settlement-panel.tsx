import type { ComponentChildren } from 'preact';
import { Fragment } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { SessionView, SettlementState } from '../session/session-view.ts';
import { Gain } from './gain.tsx';
import { useGame } from './use-session.ts';

interface Props {
  session: SessionView;
  /** Which one is picked. The first home when none is. */
  picked: number | undefined;
  open: boolean;
  /** Shows the land it stands on. */
  onLand: (settlement: SettlementState) => void;
}

/** One of the player's settlements, as in the mockup of report 055. */
export function SettlementPanel({ session, picked, open, onLand }: Props) {
  const settlement = useGame(
    session,
    ({ settlements }) => settlements.find(({ id }) => id === picked) ?? settlements[0],
    picked,
  );
  const panel = useRef<HTMLDivElement>(null);
  useShowMore(panel);
  if (!settlement) return null;
  const { id, name, tier, title, people, regions, neighbours } = settlement;
  return (
    <div
      // Another settlement begins at the top again.
      key={id}
      ref={panel}
      id="settlement"
      class={`panel right ${open ? 'open' : ''}`}
      role="region"
      aria-label={`Settlement: ${name}`}
    >
      <div class="title">
        <b>{name}</b>
        <span class="tier">{title ? `${tier} · ${title}` : tier}</span>
      </div>
      <div class="under">
        <span class="note">
          {people} people · {regions.length} region{regions.length > 1 ? 's' : ''}
        </span>
        {session.region(regions[0] ?? -1) && (
          <button class="btn here" onClick={() => onLand(settlement)}>
            See the land
          </button>
        )}
      </div>
      <Next settlement={settlement} />
      <Food settlement={settlement} />
      <Homes settlement={settlement} />
      <Work settlement={settlement} />
      <Stores settlement={settlement} />
      {neighbours.length > 0 && <h3>Neighbours</h3>}
      {neighbours.map((neighbour) => (
        <div key={neighbour} class="note">
          {neighbour}
        </div>
      ))}
    </div>
  );
}

interface Part {
  settlement: SettlementState;
}

function Next({ settlement: { next, people } }: Part) {
  if (!next) return null;
  return (
    <>
      <Head side={`${people} of ${next.people} people`}>Next: {next.tier}</Head>
      <div class="prog">
        <Filled share={people / next.people} />
      </div>
      <ul class="needs">
        {next.needs.map(({ what, done }) => (
          <li key={what} class={done ? 'done' : ''}>
            <i aria-hidden="true">{done ? '✓' : ''}</i>
            {what}
            <span class="spoken">{done ? ' (done)' : ' (still needed)'}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Food({ settlement: { food } }: Part) {
  if (!food) return null;
  const days = Math.floor(food.days);
  const lasts = days < 1 ? 'less than a day left' : `for ${days} ${days === 1 ? 'day' : 'days'}`;
  return (
    <>
      <Head side={food.days > 0 ? lasts : 'none left'}>Food</Head>
      <div class="chips">
        {food.groups.map(({ name, eaten }) => (
          <span key={name} class={eaten ? 'chip' : 'chip off'}>
            {name}
            {!eaten && <span class="spoken"> (not eaten)</span>}
          </span>
        ))}
      </div>
      {food.words && <div class={food.hungry ? 'note warn' : 'note'}>{food.words}</div>}
    </>
  );
}

function Homes({ settlement: { homes, sites } }: Part) {
  return (
    <>
      <Head side={`room for ${homes.room}`}>Homes</Head>
      <div class={homes.full ? 'note warn' : 'note'}>{homes.words}</div>
      {sites.length > 0 && (
        <div class="jobs sites">
          {sites.map(({ name, done, waitsFor }, i) => (
            <Fragment key={i}>
              <span>{name}</span>
              {waitsFor === undefined ? (
                <>
                  <Bar share={done} />
                  <span>{done > 0 ? `${Math.floor(done * 100)}%` : 'next'}</span>
                </>
              ) : (
                <span class="wait">waits for {waitsFor}</span>
              )}
            </Fragment>
          ))}
        </div>
      )}
    </>
  );
}

function Work({ settlement: { work, people, others } }: Part) {
  const busy = work.reduce((sum, row) => sum + row.people, 0);
  if (busy === 0) {
    return (
      <>
        <Head>Work</Head>
        <div class="note">Nobody has a job yet.</div>
      </>
    );
  }
  return (
    <>
      <Head side={`${busy} of ${people} people`}>Work</Head>
      <div class="jobs">
        {work.map((row) => (
          <Fragment key={row.kind}>
            <span>{row.kind}</span>
            <Bar share={row.people / busy} />
            <span>{row.people}</span>
            {row.parts.length > 0 && <small>{row.parts.join(' · ')}</small>}
          </Fragment>
        ))}
      </div>
      {others && <div class="note rest">{others}</div>}
    </>
  );
}

function Stores({ settlement: { stores, sharedWith } }: Part) {
  const last = sharedWith.at(-1);
  const names = sharedWith.length > 1 ? `${sharedWith.slice(0, -1).join(', ')} and ${last}` : last;
  return (
    <>
      <Head>Stores</Head>
      {names && <div class="note">Shared by road with {names}</div>}
      {stores.length === 0 && <div class="note">Nothing in store yet.</div>}
      {stores.map(({ name, room, goods }) => (
        <Fragment key={name}>
          <h4>
            {name}
            {room !== undefined && <span>up to {room.toLocaleString('en')} of each</span>}
          </h4>
          <div class="stores">
            {goods.map((good) => (
              <div key={good.id}>
                <small>{good.name}</small>
                {good.amount < 1 ? '<1' : Math.floor(good.amount).toLocaleString('en')}
                {good.full && <em class="full">full</em>}
                <Gain amount={good.gained} />
              </div>
            ))}
          </div>
        </Fragment>
      ))}
    </>
  );
}

function Head({ children, side }: { children: ComponentChildren; side?: string }) {
  return (
    <h3>
      {/* One piece, so that only `side` moves to the right. */}
      <b>{children}</b>
      {side && <span>{side}</span>}
    </h3>
  );
}

const Bar = ({ share }: { share: number }) => (
  <div class="bar">
    <Filled share={share} />
  </div>
);

const Filled = ({ share }: { share: number }) => (
  <div style={{ width: `${Math.min(1, share) * 100}%` }} />
);

/** Fades the panel's lower edge while there is more below it. */
function useShowMore(panel: { current: HTMLDivElement | null }): void {
  // Runs after every change of the panel, as its height may be another one then.
  useLayoutEffect(() => {
    const box = panel.current;
    if (!box) return;
    const look = (): void => {
      const below = box.scrollHeight - box.clientHeight - box.scrollTop > 6;
      box.classList.toggle('below', below);
    };
    look();
    box.addEventListener('scroll', look);
    addEventListener('resize', look);
    return () => {
      box.removeEventListener('scroll', look);
      removeEventListener('resize', look);
    };
  });
}
