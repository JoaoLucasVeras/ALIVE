import type { Holder, RegionState } from '../session/session-view.ts';

/** The colour of a people, or a hollow mark for nobody. */
export function HolderDot({ who }: { who: Holder | null }) {
  return <i class={`dot ${who ? '' : 'none'}`} style={who ? { background: colourOf(who) } : {}} />;
}
export const colourOf = ({ civ }: Holder): string => `var(--${COLOURS[civ % COLOURS.length]})`;
/** The same as on the map, where they also begin again after the seventh people. */
const COLOURS = ['accent', 'rival', 'rival2', 'rival3', 'rival4', 'rival5', 'rival6'];

/** Who holds a region, in words. */
export function ownerWords({ known, owner }: RegionState): string {
  if (known === 'never') return 'Your people have never seen this land';
  if (owner === undefined) return 'Seen before. Who holds it today is not known';
  if (owner === null) return 'Nobody holds this land';
  return owner.you ? `${owner.name} · your land` : `Held by ${owner.name.toLowerCase()}`;
}

/** What a region is called: its rare place, or else its main ground. */
export function regionTitle({ site, ground }: RegionState): string {
  return site ?? ground[0]?.name ?? 'Unknown land';
}
