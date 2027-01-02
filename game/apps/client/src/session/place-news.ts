import type { Civilisation, Settlement } from '@alive/sim';
import { LEARNING_ROLE } from '@alive/sim';
import { withArticle } from './advisor-words.ts';
import { DESIGN } from './design-data.ts';
import { roleIn } from './role-words.ts';
import { TIER_NAMES } from './tier-names.ts';

/** What was known of a place on the last day. */
export interface PlaceBefore {
  tier: Settlement['tier'];
  roles: readonly string[];
  /** The role it was changing to. */
  to: string | null;
  /** How many regions it covered. */
  regions: number;
}

export interface PlaceNews {
  text: string;
  /** Told at once. It happens only a few times in a game. */
  grew: boolean;
}

export const placeNow = ({ tier, roles, newRole, regions }: Settlement): PlaceBefore => ({
  tier,
  roles,
  to: newRole?.to ?? null,
  regions: regions.length,
});

const WHY: Readonly<Record<string, string>> = {
  farming: 'Plains lie all around us',
  mining: 'Hills lie all around us',
  timber: 'Forests lie all around us',
};

/** What is to tell of a place that became larger, or whose role changes. */
export function placeNews(
  home: Settlement,
  before: PlaceBefore,
  { focus }: Pick<Civilisation, 'focus'>,
): PlaceNews | undefined {
  const now = placeNow(home);
  const gained = now.roles.find((role) => !before.roles.includes(role));
  if (now.tier !== before.tier) {
    const first = `We are ${withArticle(TIER_NAMES[now.tier].toLowerCase())} now.`;
    return { text: gained ? `${first} ${takenText(gained, focus)}` : first, grew: true };
  }
  if (gained) return { text: `We have turned to ${roleIn(gained)}.`, grew: false };
  if (now.to === before.to) return undefined;
  if (now.to === null) {
    const [role = ''] = now.roles;
    return { text: `Technology is as it was, so we stay with ${roleIn(role)}.`, grew: false };
  }
  const why = now.to === LEARNING_ROLE ? 'Technology is High' : 'Technology is not High any more';
  const { days } = home.newRole ?? { days: DESIGN.defaults.roleChangeDays };
  const text = `${why}, so we turn to ${roleIn(now.to)}. That takes ${howLong(days)}.`;
  return { text, grew: false };
}

function takenText(role: string, focus: Civilisation['focus']): string {
  const high = role === LEARNING_ROLE && focus.technology === 'high';
  const why = WHY[role] ?? (high ? 'Technology is High' : 'The land suits nothing better');
  return `${why}, so we turn to ${roleIn(role)}.`;
}

const howLong = (days: number): string =>
  days === DESIGN.defaults.time.daysPerYear ? 'a year' : `${days} days`;
