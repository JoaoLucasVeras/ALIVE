import { DESIGN } from '../session/design-data.ts';
import { isPlayable, technologyName } from '../session/tree-words.ts';
import type { Band } from './tree-layout.ts';
import { BANDS, BRANCHES, HEIGHT, LANES, WAYS_TOP } from './tree-layout.ts';

/** So many technologies of an era open the next one. */
export const TO_OPEN = DESIGN.defaults.research.signatureAfterTechnologies;
export const BRANCH_NAMES = { land: 'Land', craft: 'Craft', society: 'Society' };

export const knownIn = ({ technologies }: Band, known: readonly string[]): number =>
  technologies.filter(({ id }) => known.includes(id)).length;

interface Props {
  index: number;
  known: readonly string[];
  /** Whether it is the one after the era that people live in. */
  next: boolean;
}

/** The ground of one era, with its name and what opens it. */
export function TreeEra({ index, known, next }: Props) {
  const band = BANDS[index];
  const before = BANDS[index - 1];
  if (!band) return null;
  const { id, name, x, width, opener, asks } = band;
  const have = before ? Math.min(TO_OPEN, knownIn(before, known)) : 0;
  return (
    <section
      class="era-band"
      style={{ left: `${x}px`, width: `${width}px`, height: `${HEIGHT}px` }}
    >
      <h3>{name} era</h3>
      <p>
        {!opener || !before ? (
          'Where every people begins'
        ) : next ? (
          <>
            <span class="six" aria-hidden="true">
              {Array.from({ length: TO_OPEN }, (_, i) => (
                <i key={i} class={i < have ? 'on' : ''} />
              ))}
            </span>
            {`${have} of ${TO_OPEN} ${before.name} technologies, then ${technologyName(opener.id)}`}
          </>
        ) : (
          `Opens with ${technologyName(opener.id)}`
        )}
        {!isPlayable(id) && <em>Comes later</em>}
      </p>
      {BRANCHES.map((branch, lane) => (
        <small key={branch} style={{ top: `${(LANES[lane] ?? 0) - 20}px` }}>
          {BRANCH_NAMES[branch]}
        </small>
      ))}
      {asks && (
        <small class="asks" style={{ top: `${WAYS_TOP - 22}px` }}>
          Crossroads · {asks}
        </small>
      )}
    </section>
  );
}
