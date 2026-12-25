import type { Speed } from '@alive/sim';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { SessionView } from '../session/session-view.ts';
import { AdvisorsFeed } from './advisors-feed.tsx';
import { DecisionCard } from './decision-card.tsx';
import { GuidancePanel } from './guidance-panel.tsx';
import { GuideCard } from './guide-card.tsx';
import { OrderComposer } from './order-composer.tsx';
import { SettlementPanel } from './settlement-panel.tsx';
import type { MapControl } from './small-map.tsx';
import { SmallMap } from './small-map.tsx';
import { StoppedCard } from './stopped-card.tsx';
import { TopBar } from './top-bar.tsx';

type Side = 'guidance' | 'settlement';

interface Props {
  session: SessionView;
  map: MapControl;
}

/** Every panel around the map. On a phone the side panels open with buttons, one at a time. */
function App({ session, map }: Props) {
  const [side, setSide] = useState<Side>();
  const [composing, setComposing] = useState(false);
  const speedBefore = useRef<Speed>(1);

  const openComposer = (): void => {
    speedBefore.current = session.getState().speed;
    session.send({ type: 'SetSpeed', speed: 0 });
    setSide(undefined);
    setComposing(true);
  };
  const closeComposer = (): void => {
    session.send({ type: 'SetSpeed', speed: speedBefore.current });
    setComposing(false);
    requestAnimationFrame(() => document.getElementById('giveOrder')?.focus());
  };
  useEffect(() => {
    if (!composing) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeComposer();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [composing]);

  const toggle = (name: Side, label: string) => (
    <button
      aria-expanded={side === name}
      aria-controls={name}
      onClick={() => setSide(side === name ? undefined : name)}
    >
      {label}
    </button>
  );
  return (
    <>
      <TopBar session={session} held={composing} />
      <GuidancePanel session={session} open={side === 'guidance'} onGiveOrder={openComposer} />
      <SettlementPanel session={session} open={side === 'settlement'} />
      <AdvisorsFeed session={session} />
      {composing && <OrderComposer session={session} onClose={closeComposer} />}
      {!composing && <DecisionCard session={session} />}
      <StoppedCard session={session} />
      <GuideCard session={session} hidden={composing} onGiveOrder={openComposer} />
      <SmallMap map={map} />
      <div class="toggles">
        {toggle('guidance', 'Orders')}
        {toggle('settlement', 'Settlement')}
      </div>
    </>
  );
}

export function showPanels(place: HTMLElement, session: SessionView, map: MapControl): void {
  render(<App session={session} map={map} />, place);
}

/** Only the small map, for land without a game. */
export function showOnlySmallMap(place: HTMLElement, map: MapControl): void {
  render(<SmallMap map={map} />, place);
}
