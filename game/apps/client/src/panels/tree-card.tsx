import type { Technology } from '@alive/data';
import { toNumber } from '@alive/sim';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { capital, days, nameOf } from '../session/advisor-words.ts';
import { DESIGN } from '../session/design-data.ts';
import type { LearningState } from '../session/session-view.ts';
import type { Told } from '../session/tree-words.ts';
import {
  daysFor,
  listed,
  nice,
  priceOf,
  technologyName,
  whatItDoes,
} from '../session/tree-words.ts';
import { BRANCH_NAMES, TO_OPEN } from './tree-era.tsx';
import type { Way } from './tree-layout.ts';
import { KINDS, leadsTo, WAYS } from './tree-layout.ts';
import { useShowMore } from './use-show-more.ts';

interface CardProps {
  onPick: (id: string) => void;
  onClose: () => void;
}

const SIGNS = { yes: ['ok', 'Yes', '✓'], partly: ['part', 'Partly', '○'], no: ['no', 'No', '✕'] };

/** What the tree tells about the technology that was pressed. */
export function TechnologyCard({
  row,
  told,
  now,
  onPick,
  onClose,
}: CardProps & { row: Technology; told: Told; now: LearningState }) {
  const { id, requires, signature, offered, research } = row;
  const { standing, answer, more, percent, grounds } = told;
  const known = standing === 'known';
  const gives = [
    ...DESIGN.buildings.filter(({ technology }) => technology === id).map(({ name }) => nice(name)),
    ...DESIGN.recipes
      .filter((one) => one.technology === id)
      .map((one) => capital(nameOf(one.makes))),
  ];
  const era = DESIGN.eras.find((one) => one.id === row.era)?.name ?? '';
  const price = priceOf(row);
  const left = offered && standing !== 'learning' ? daysFor(row, now) : undefined;
  const after = leadsTo(id);
  const links = (ids: readonly string[]) => <Links ids={ids} known={now.known} onPick={onPick} />;
  return (
    <Card name={nice(row.name)} onClose={onClose}>
      <p class="what">{whatItDoes(row)}</p>
      <span class="tag">{`${era} era · ${BRANCH_NAMES[row.branch]}`}</span>
      <div class={`why ${standing}`}>
        <span class="av" aria-hidden="true">
          S
        </span>
        <small>Would your people pick it?</small>
        <b>{answer}</b>
        {percent !== undefined && (
          <div class="prog" role="img" aria-label={`${percent}% done`}>
            <div style={{ width: `${percent}%` }} />
          </div>
        )}
        {more && <p>{more}</p>}
        {grounds.length > 0 && (
          <ul>
            {grounds.map(({ holds, text }) => {
              const [name, label, sign] = SIGNS[holds];
              return (
                <li key={text} class={name}>
                  <span role="img" aria-label={label}>
                    {sign}
                  </span>
                  {text}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {!known && (
        <>
          <h3>Costs</h3>
          <p>{row.needs.length > 0 ? `${price}, used up when they begin` : price}</p>
          <p>
            {`${toNumber(research)} research`}
            {left !== undefined && `, about ${days(left)} with your ${now.people} people`}
          </p>
        </>
      )}
      {requires.length > 0 && (
        <>
          <h3>Builds on</h3>
          {links(requires)}
        </>
      )}
      {signature && (
        <p class="note">{`It opens its era, and also takes ${TO_OPEN} technologies of the era before.`}</p>
      )}
      {gives.length > 0 && (
        <>
          <h3>{known ? 'Gave them' : 'Gives them'}</h3>
          <p>{[...new Set(gives)].join(', ')}</p>
        </>
      )}
      {after.length > 0 && (
        <>
          <h3>Leads to</h3>
          {links(after)}
        </>
      )}
      {!known && offered && standing !== 'learning' && (
        <button class="btn order" disabled title="Comes later">
          Ask them to learn this · comes later
        </button>
      )}
    </Card>
  );
}

/** What the tree tells about one way of a crossroads. */
export function WayCard({
  way,
  known,
  onPick,
  onClose,
}: CardProps & { way: Way; known: readonly string[] }) {
  const { name, era, kind, requires, land, effect, amount, needs } = way;
  const others = [...WAYS.values()].filter((one) => one.era === era && one !== way);
  return (
    <Card name={name} onClose={onClose}>
      <p class="what">{effect.replace('{n}', String(amount))}.</p>
      <span class="tag">A way · {KINDS.get(kind)}</span>
      <div class="why">
        <b>You choose this one yourself.</b>
        <p>
          {`At a crossroads your people follow one way, and the other closes. This one closes ${listed(others.map((one) => one.name))}.`}
        </p>
      </div>
      <h3>Opens with</h3>
      <Links ids={[requires]} known={known} onPick={onPick} />
      <h3>Costs</h3>
      <p>{capital(nameOf(needs))}, and research</p>
      <h3>Half again as strong with</h3>
      <p>{capital(nameOf(land))} on your land, or from trade</p>
      <p class="note">Crossroads come with the Bronze era.</p>
    </Card>
  );
}

function Card({
  name,
  onClose,
  children,
}: {
  name: string;
  onClose: () => void;
  children: ComponentChildren;
}) {
  const box = useRef<HTMLDivElement>(null);
  useShowMore(box);
  return (
    <aside class="ask" aria-label={name}>
      <div ref={box}>
        <div class="title">
          <b>{name}</b>
          <button class="close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </div>
    </aside>
  );
}

function Links({
  ids,
  known,
  onPick,
}: {
  ids: readonly string[];
  known: readonly string[];
  onPick: (id: string) => void;
}) {
  return (
    <div class="links">
      {ids.map((id) => (
        <button key={id} onClick={() => onPick(id)}>
          {known.includes(id) && <span aria-hidden="true">✓ </span>}
          {technologyName(id)}
        </button>
      ))}
    </div>
  );
}
