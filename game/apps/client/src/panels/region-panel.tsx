import type { ComponentChildren } from 'preact';
import type { RegionState, SessionView } from '../session/session-view.ts';
import { colourOf, HolderDot, ownerWords, regionTitle } from './holder.tsx';
import { useGame } from './use-session.ts';

interface Props {
  session: SessionView;
  /** The region's id. */
  region: number;
  open: boolean;
  onClose: () => void;
  /** Shows the player's settlement that stands here. */
  onSettlement: (id: number) => void;
}

/** What the player's people knows of one region. */
export function RegionPanel({ session, region: id, open, onClose, onSettlement }: Props) {
  const { region, home } = useGame(
    session,
    ({ settlements }) => ({
      region: session.region(id),
      home: settlements.find(({ regions }) => regions.includes(id)),
    }),
    id,
  );
  if (!region) return null;
  const { known, ground, climate, beside, resources, owner, claims } = region;
  const title = regionTitle(region);
  return (
    <div id="region" class={`panel right ${open ? 'open' : ''}`} role="region" aria-label="Land">
      <div class="title">
        <b>{title}</b>
        <button class="close" aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      <div class="note">
        {owner !== undefined && <HolderDot who={owner} />}
        {ownerWords(region)}
      </div>
      {home && (
        <button class="btn here" onClick={() => onSettlement(home.id)}>
          Back to {home.name}
        </button>
      )}
      {known !== 'never' && (
        <>
          <h3>Ground</h3>
          <div class="jobs land">
            {ground.map(({ name, percent }) => (
              <Bar key={name} name={name} share={percent / 100} value={`${percent}%`} />
            ))}
          </div>
          <div class="note">{[climate, ...beside].join(' · ')}</div>
          <h3>Resources</h3>
          <Resources resources={resources} known={known} />
        </>
      )}
      {claims && (
        <>
          <h3>Claims</h3>
          {claims.length === 0 && (
            <div class="note">{owner ? 'Nobody else claims it.' : 'Nobody claims this land.'}</div>
          )}
          {claims.length > 0 && (
            <div class="jobs land">
              {claims.map(({ by, percent, strength }) => (
                <Bar
                  key={by.civ}
                  name={
                    <>
                      <HolderDot who={by} />
                      {by.name}
                    </>
                  }
                  share={percent / 100}
                  colour={colourOf(by)}
                  value={amount(strength)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Resources({ resources, known }: Pick<RegionState, 'resources' | 'known'>) {
  if (resources.length === 0) return <div class="note">None that your people know of.</div>;
  if (known === 'before') {
    return (
      <>
        <div>{resources.map(({ name }) => name).join(', ')}</div>
        <div class="note">How much is left today is not known.</div>
      </>
    );
  }
  const lasting = resources.filter(({ left }) => left === undefined);
  const lines = resources.length - lasting.length;
  return (
    <>
      {lines > 0 && (
        <div class="jobs land">
          {resources.map(
            ({ name, left, size = 0 }) =>
              left !== undefined && (
                <Bar key={name} name={name} share={size && left / size} value={amount(left)} />
              ),
          )}
        </div>
      )}
      {lasting.length > 0 && (
        <div class="note">
          Never runs out: {lasting.map(({ name }) => name.toLowerCase()).join(', ')}
        </div>
      )}
    </>
  );
}

interface BarProps {
  name: ComponentChildren;
  /** How full it is, from 0 to 1. */
  share: number;
  value: string;
  colour?: string;
}

function Bar({ name, share, value, colour }: BarProps) {
  return (
    <>
      <span>{name}</span>
      <div class="bar">
        <div style={{ width: `${share * 100}%`, ...(colour && { background: colour }) }} />
      </div>
      <span>{value}</span>
    </>
  );
}

const amount = (value: number): string =>
  value.toLocaleString('en', { maximumFractionDigits: value < 10 ? 1 : 0 });
