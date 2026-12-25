import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Pointed, Selection } from '../session/selection.ts';
import type { SessionView } from '../session/session-view.ts';
import { HolderDot, ownerWords, regionTitle } from './holder.tsx';
import { useSelection } from './use-selection.ts';
import { useGame } from './use-session.ts';

/** Pixels between the mouse and the card, and between the card and the edge of the screen. */
const AWAY = 16;
const EDGE = 8;

/** The small card beside the mouse, with the main facts of the region under it. */
export function HoverCard({ session, selection }: { session: SessionView; selection: Selection }) {
  const pointed = useSelection(selection, (from) => from.pointed);
  const picked = useSelection(selection, (from) => from.picked);
  // The panel already tells everything about picked land.
  const isOpen = picked?.settlement === undefined && picked?.region === pointed?.region;
  if (!pointed?.card || isOpen) return null;
  return <Card session={session} region={pointed.region} at={pointed.card} />;
}

interface Props {
  session: SessionView;
  region: number;
  at: NonNullable<Pointed['card']>;
}

function Card({ session, region: id, at }: Props) {
  const region = useGame(session, () => session.region(id), id);
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: '0', top: '0' });
  useLayoutEffect(() => {
    if (!box.current) return;
    const { offsetWidth: width, offsetHeight: height } = box.current;
    // On the other side of the mouse where there is no room.
    const fit = (from: number, size: number, screen: number): string => {
      const after = from + AWAY + size + EDGE <= screen;
      return `${after ? from + AWAY : Math.max(EDGE, from - AWAY - size)}px`;
    };
    setPlace({ left: fit(at.x, width, innerWidth), top: fit(at.y, height, innerHeight) });
  }, [at, region]);
  if (!region) return null;
  const { ground, resources, owner, claims = [] } = region;
  const others = ground.slice(1).map(({ name }) => name.toLowerCase());
  return (
    <div ref={box} class="panel hover" role="tooltip" style={place}>
      <b>{regionTitle(region)}</b>
      {others.length > 0 && <span class="note"> with {others.join(' and ')}</span>}
      {resources.length > 0 && <div>{resources.map(({ name }) => name).join(', ')}</div>}
      <div class="note">
        {owner !== undefined && <HolderDot who={owner} />}
        {ownerWords(region)}
      </div>
      {claims.map(({ by, percent }) => (
        <div key={by.civ} class="note">
          <HolderDot who={by} />
          {by.name}’s claim: {percent}%
        </div>
      ))}
    </div>
  );
}
