import type { TargetedFocusEvent } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { DESIGN } from '../session/design-data.ts';
import type { LearningState, SessionView } from '../session/session-view.ts';
import { nice, tellOf } from '../session/tree-words.ts';
import { EffectIcon, mainEffect } from './effect-icon.tsx';
import { TechnologyCard, WayCard } from './tree-card.tsx';
import { knownIn, TreeEra } from './tree-era.tsx';
import {
  BANDS,
  BOX,
  chainFrom,
  HEIGHT,
  KINDS,
  leadsTo,
  LINES,
  PLACES,
  requiredBy,
  TECHNOLOGIES,
  WAYS,
  WIDTH,
} from './tree-layout.ts';
import { TreePriority } from './tree-priority.tsx';
import { useGame } from './use-session.ts';
import { useTreeView } from './use-tree-view.ts';

/** Names longer than this get smaller letters. */
const LONG = 20;
const KEY = [
  ['known', 'Known'],
  ['learning', 'Learning'],
  ['next', 'Next'],
  ['open', 'Could learn'],
  ['blocked', 'Goods not nearby'],
  ['locked', 'Something else first'],
];

interface Props {
  session: SessionView;
  onClose: () => void;
}

/** Everything a people can ever learn, over the map. Nothing to show for a people without a home. */
export function TechnologyTree({ session, onClose }: Props) {
  const now = useGame(session, (game) => game.learning);
  return now ? <Tree session={session} now={now} onClose={onClose} /> : null;
}

function Tree({ session, now, onClose }: Props & { now: LearningState }) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [picked, pick] = useState<string>();
  const tree = useTreeView(stage, now.technology ?? now.next ?? undefined);
  const { view } = tree;
  const told = useMemo(
    () => new Map(DESIGN.technologies.map((row) => [row.id, tellOf(row, now)])),
    [now],
  );
  const { before, after } = useMemo(() => around(picked), [picked]);
  const era = BANDS.reduce((last, band, i) => (knownIn(band, now.known) > 0 ? i : last), 0);

  const unpick = (): void => {
    pick(undefined);
    box.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => box.current?.focus({ preventScroll: true }), []);
  // The card makes the tree smaller, and must not hide what was pressed.
  useLayoutEffect(() => {
    if (!picked) return;
    tree.stay();
    tree.show(picked);
  }, [picked]);
  useEffect(() => {
    // First, before the key clears what is picked on the map.
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      if (picked) unpick();
      else onClose();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [picked, onClose]);

  const mark = (id: string): string =>
    !picked
      ? ''
      : id === picked
        ? 'picked'
        : before.has(id)
          ? 'before'
          : after.has(id)
            ? 'after'
            : 'aside';
  /** What every box shares, of a technology and of a way. */
  const boxProps = (id: string) => {
    const { x, y } = PLACES.get(id) ?? { x: 0, y: 0 };
    return {
      'data-id': id,
      'aria-pressed': picked === id,
      style: { left: `${x}px`, top: `${y}px`, width: `${BOX.width}px`, height: `${BOX.height}px` },
      onFocus: ({ currentTarget }: TargetedFocusEvent<HTMLButtonElement>): void => {
        if (currentTarget.matches(':focus-visible')) tree.show(id);
      },
      onClick: (): void => {
        if (tree.isPress()) pick(picked === id ? undefined : id);
      },
    };
  };
  const lineMark = (from: string, to: string): string => {
    if (!picked) return '';
    if (before.has(from) && (to === picked || before.has(to))) return 'before';
    return after.has(to) && (from === picked || after.has(from)) ? 'after' : 'aside';
  };

  const row = TECHNOLOGIES.get(picked ?? '');
  const way = WAYS.get(picked ?? '');
  const answer = told.get(picked ?? '');
  return (
    <div
      ref={box}
      class={`panel tree ${picked ? 'asking' : ''}`}
      role="dialog"
      aria-labelledby="treeTitle"
      tabIndex={-1}
    >
      <header>
        <div class="name">
          <h2 id="treeTitle">What your people know</h2>
          <small>{`${now.known.length} of ${DESIGN.technologies.length} technologies`}</small>
        </div>
        <TreePriority session={session} />
        <button class="close" aria-label="Close the tree" onClick={onClose}>
          ×
        </button>
        <nav aria-label="Eras">
          {BANDS.map((band, i) => {
            const [have, all] = [knownIn(band, now.known), band.technologies.length];
            return (
              <button
                key={band.id}
                class={tree.isInView(i) ? 'on' : ''}
                onClick={() => tree.showEra(i)}
              >
                <b>{band.name}</b>
                <span class="dots" aria-hidden="true">
                  <i style={{ width: `${(have * 100) / all}%` }} />
                </span>
                <small>{`${have} of ${all}`}</small>
              </button>
            );
          })}
        </nav>
      </header>
      <div class="both">
        <div
          ref={stage}
          class={`stage ${view.zoom < 0.6 ? 'small' : ''}`}
          {...tree.hands}
          onClick={({ target }) => {
            if (tree.isPress() && target instanceof Element && !target.closest('button')) {
              pick(undefined);
            }
          }}
        >
          <div
            class="board"
            style={{
              width: `${WIDTH}px`,
              height: `${HEIGHT}px`,
              transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`,
              '--zoom': view.zoom,
            }}
          >
            {BANDS.map(({ id }, i) => (
              <TreeEra key={id} index={i} known={now.known} next={i === era + 1} />
            ))}
            <svg class="lines" width={WIDTH} height={HEIGHT} aria-hidden="true">
              {LINES.map(({ from, to, path }) => (
                <path
                  key={`${from} ${to}`}
                  d={path}
                  class={`${lineMark(from, to)} ${now.known.includes(from) ? 'from' : ''}`}
                />
              ))}
            </svg>
            {DESIGN.technologies.map(({ id, name, signature, effectTypes }) => {
              const { standing, short, percent } = told.get(id) ?? {
                standing: 'locked',
                short: '',
              };
              const { style, ...rest } = boxProps(id);
              return (
                <button
                  key={id}
                  class={`tech ${standing} ${mark(id)}`}
                  aria-label={`${nice(name)}. ${short}`}
                  style={{ ...style, ...(percent !== undefined && { '--done': `${percent}%` }) }}
                  {...rest}
                >
                  <i>
                    <EffectIcon kind={mainEffect(effectTypes)} />
                  </i>
                  <b class={name.length > LONG ? 'long' : ''}>
                    {signature && <em title="Opens its era">★</em>}
                    {nice(name)}
                  </b>
                  <small>{short}</small>
                  {standing === 'known' && (
                    <span class="tick" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
            {[...WAYS.values()].map(({ id, name, kind }) => (
              <button key={id} class={`tech way ${mark(id)}`} {...boxProps(id)}>
                <i>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 21v-7M12 14 5 5M12 14l7-9M5 10V5h5M14 5h5v5" />
                  </svg>
                </i>
                <b>{name}</b>
                <small>{KINDS.get(kind)}</small>
              </button>
            ))}
          </div>
        </div>
        {row && answer && (
          <TechnologyCard
            key={row.id}
            {...{ row, now, told: answer, onPick: pick, onClose: unpick }}
          />
        )}
        {way && (
          <WayCard key={way.id} {...{ way, known: now.known, onPick: pick, onClose: unpick }} />
        )}
      </div>
      <footer>
        <div class="key" aria-label="What the colours mean">
          {KEY.map(([name, text]) => (
            <span key={name} class={name}>
              {text}
            </span>
          ))}
        </div>
        <div class="zooms" role="group" aria-label="Zoom">
          <button aria-label="Closer" onClick={() => tree.zoomBy(1.3)}>
            +
          </button>
          <button aria-label="Farther" onClick={() => tree.zoomBy(1 / 1.3)}>
            −
          </button>
          <button class="whole" onClick={tree.showAll}>
            Whole tree
          </button>
        </div>
      </footer>
    </div>
  );
}

/** What the picked one builds on, and what builds on it. Nothing builds on a way. */
function around(picked: string | undefined): { before: Set<string>; after: Set<string> } {
  if (!picked) return { before: new Set(), after: new Set() };
  const way = WAYS.get(picked);
  if (way) {
    return { before: chainFrom(way.requires, requiredBy).add(way.requires), after: new Set() };
  }
  return { before: chainFrom(picked, requiredBy), after: chainFrom(picked, leadsTo) };
}
