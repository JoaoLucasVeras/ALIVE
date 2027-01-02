import type { Region } from './region.ts';
import { mainTerrain } from '@alive/mapgen';

/** Names for new places, most of them from the mockups. The first that fits its land and is free is taken. */
const NAMES: readonly { name: string; fits?: (land: Region) => boolean }[] = [
  { name: 'Riverbend', fits: ({ rivers }) => rivers.length > 0 },
  { name: 'Oakridge', fits: (land) => mainTerrain(land) === 'forest' },
  { name: 'Cliffside', fits: (land) => mainTerrain(land) === 'hills' },
  { name: 'Fenwatch', fits: (land) => mainTerrain(land) === 'wetland' },
  { name: 'Rivermark', fits: ({ rivers }) => rivers.length > 0 },
  { name: 'Hearthwood', fits: (land) => mainTerrain(land) === 'forest' },
  { name: 'Stonemere', fits: (land) => mainTerrain(land) === 'hills' },
  { name: 'Willowmere', fits: ({ rivers }) => rivers.length > 0 },
  { name: 'Brackenwood', fits: (land) => mainTerrain(land) === 'forest' },
  { name: 'Highmeadow', fits: (land) => mainTerrain(land) === 'hills' },
  ...['Embervale', 'Dawnreach', 'Ashvale', 'Mossford', 'Thornfield', 'Larkmoor'].map((name) => ({
    name,
  })),
];

/** A name that none of these places has yet. */
export function nameFor(land: Region, taken: ReadonlySet<string>): string {
  for (let again = ''; ; again += 'New ') {
    const row = NAMES.find(
      ({ name, fits }) => !taken.has(again + name) && (fits === undefined || fits(land)),
    );
    if (row) return again + row.name;
  }
}
