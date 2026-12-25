import { Fragment } from 'preact';
import type { SessionView, SettlementState } from '../session/session-view.ts';
import { Gain } from './gain.tsx';
import { useGame } from './use-session.ts';

const STORES = [
  ['food', 'Food'],
  ['wood', 'Wood'],
  ['stone', 'Stone'],
] as const;

interface Props {
  session: SessionView;
  /** Which one is picked. The first home when none is. */
  picked: number | undefined;
  open: boolean;
  /** Shows the land it stands on. */
  onLand: (settlement: SettlementState) => void;
}

export function SettlementPanel({ session, picked, open, onLand }: Props) {
  const settlement = useGame(
    session,
    ({ settlements }) => settlements.find(({ id }) => id === picked) ?? settlements[0],
    picked,
  );
  if (!settlement) return null;
  const { name, tier, title, people, regions, next, workers, stores, gained } = settlement;
  const working = workers.reduce((sum, job) => sum + job.people, 0) || 1;
  return (
    <div
      id="settlement"
      class={`panel right ${open ? 'open' : ''}`}
      role="region"
      aria-label={`Settlement: ${name}`}
    >
      <div class="title">
        <b>{name}</b>
        <span class="tier">{title ? `${tier} · ${title}` : tier}</span>
      </div>
      <div class="note">
        {people} people · {regions.length} region{regions.length > 1 ? 's' : ''}
      </div>
      {session.region(regions[0] ?? -1) && (
        <button class="btn here" onClick={() => onLand(settlement)}>
          See the land here
        </button>
      )}
      {next && (
        <>
          <h3>Next tier: {next.tier}</h3>
          <div class="prog">
            <div style={{ width: `${Math.min(100, (people / next.people) * 100)}%` }} />
          </div>
          <div class="note">
            {people} of {next.people} people · also needs {next.needs}
          </div>
        </>
      )}
      {settlement.homes && <h3>Homes</h3>}
      {settlement.homes && <div class="note">{settlement.homes}</div>}
      {workers.length > 0 && <h3>Workers</h3>}
      <div class="jobs">
        {workers.map((job) => (
          <Fragment key={job.job}>
            <span>{job.job}</span>
            <div class="bar">
              <div style={{ width: `${(job.people / working) * 100}%` }} />
            </div>
            <span>{job.people}</span>
          </Fragment>
        ))}
      </div>
      {settlement.others && <div class="note">{settlement.others}</div>}
      {stores && (
        <>
          <h3>Stores</h3>
          <div class="stores">
            {STORES.map(([good, label]) => (
              <div key={good}>
                <small>{label}</small>
                {stores[good]}
                <Gain amount={gained[good]} />
              </div>
            ))}
          </div>
        </>
      )}
      {settlement.neighbours.length > 0 && <h3>Neighbours</h3>}
      {settlement.neighbours.map((neighbour) => (
        <div key={neighbour} class="note">
          {neighbour}
        </div>
      ))}
    </div>
  );
}
