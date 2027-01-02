import type { GameData } from '@alive/data';
import type { Civilisation, Settlement, World } from '@alive/sim';
import { STAGES, TIERS } from '@alive/sim';

/** What a people has on one day, as far as the milestones need it. */
export interface Standing {
  world: World;
  people: Civilisation;
  homes: readonly Settlement[];
  /** Everybody in all its places. */
  size: number;
}

export interface Milestone {
  id: string;
  name: string;
  /** The item of docs/CHECKLIST.md that makes it possible, as long as nobody can get there. */
  waitsFor?: string;
  reached: (now: Standing, data: GameData) => boolean;
}

const many = (people: number): Milestone => ({
  id: `people_${people}`,
  name: `${people.toLocaleString('en-US')} people`,
  reached: ({ size }) => size >= people,
});

const knowsOf = ({ people }: Standing, era: string | undefined, data: GameData): number =>
  data.technologies.filter((row) => row.era === era && people.technologies.includes(row.id)).length;

const isPlace = ({ homes }: Standing, tier: (typeof TIERS)[number]): boolean =>
  homes.some((home) => TIERS.indexOf(home.tier) >= TIERS.indexOf(tier));

/** The steps on the way through the Stone era and into the next, about in the order they come. */
export const MILESTONES: readonly Milestone[] = [
  {
    id: 'tools',
    name: 'First tools',
    reached: ({ world, homes }, { tools }) =>
      world.stores.some(
        ({ id, goods }) =>
          homes.some(({ store }) => store === id) &&
          goods.some(({ good }) => tools.some((tier) => tier.good === good)),
      ),
  },
  {
    id: 'first_idea',
    name: 'First new technology',
    // Everybody knows how to work flint from the start.
    reached: ({ people }) => people.technologies.length > 1,
  },
  {
    id: 'bronze_ready',
    name: 'Knows enough for Bronze',
    reached: (now, data) =>
      knowsOf(now, data.eras[0]?.id, data) >= data.defaults.research.signatureAfterTechnologies,
  },
  {
    id: 'farming',
    name: 'Farming',
    reached: ({ people }) => people.technologies.includes('agriculture'),
  },
  many(50),
  { id: 'village', name: 'A village', reached: (now) => isPlace(now, 'village') },
  many(100),
  {
    id: 'second_region',
    name: 'A second region',
    reached: ({ homes }) => homes.some(({ regions }) => regions.length > 1),
  },
  many(200),
  many(1000),
  {
    id: 'second_place',
    name: 'A second place',
    waitsFor: 'item 63',
    reached: ({ homes }) => homes.length > 1,
  },
  {
    id: 'tribe',
    name: 'A tribe',
    waitsFor: 'item 121',
    reached: ({ people }) => STAGES.indexOf(people.stage) >= STAGES.indexOf('tribe'),
  },
  {
    id: 'bronze',
    name: 'The Bronze era',
    waitsFor: 'item 122',
    reached: ({ people }, { eras }) => {
      const signature = eras[1]?.signature;
      return signature != null && people.technologies.includes(signature);
    },
  },
  {
    id: 'town',
    name: 'A town',
    waitsFor: 'item 122',
    reached: (now) => isPlace(now, 'town'),
  },
];
