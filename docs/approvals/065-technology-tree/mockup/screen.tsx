// The technology tree, over the map and below the top bar. Made for the game: on approval it moves into game/apps/client/src/panels.
import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FocusLevel } from '../../../../game/packages/sim/src/index.ts';
import { checkCommand, FOCUS_LEVELS } from '../../../../game/packages/sim/src/index.ts';
import type { SessionView } from '../../../../game/apps/client/src/session/session-view.ts';
import { DESIGN } from '../../../../game/apps/client/src/session/design-data.ts';
import { useShowMore } from '../../../../game/apps/client/src/panels/use-show-more.ts';
import { Icon, kindOf } from './icons.tsx';
import type { Band, Way } from './layout.ts';
import { AFTER, ALL, BANDS, BRANCHES, BY_ID, chain, HEIGHT, KIND, LANES, line, NODE, PLACES, WAYS_AT, WIDTH } from './layout.ts';
import type { Told, Tried } from './tree-state.ts';
import { does, eraBefore, eraCount, KNOWN_OF, nice, number, price, tell, thing, TO_OPEN } from './tree-state.ts';

const BRANCH_NAMES = { land: 'Land', craft: 'Craft', society: 'Society' }, LEVELS = { low: 'Low', normal: 'Normal', high: 'High' };
const WAYS = new Map(BANDS.flatMap(({ ways }) => ways.map((way) => [way.id, way] as const)));
const LINES = ALL.flatMap(({ id, requires }) => requires.map((from) => ({ from, to: id, d: line(from, id) })));
const px = (size: number): string => `${size}px`, spot = ({ x, y }: { x: number; y: number }) => ({ left: px(x), top: px(y), width: px(NODE.width), height: px(NODE.height) });
const big = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export interface TreeProps {
  session: SessionView; now: Tried; people: number;
  /** Whether eras after the next one show what is in them. */
  far: boolean;
  onClose: () => void;
}
interface View { x: number; y: number; zoom: number }

export function TechnologyTree({ session, now, people, far, onClose }: TreeProps) {
  const focus = now.technology ?? now.next ?? undefined, [picked, pick] = useState<string>(), stage = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 }), seen = useRef(view), moved = useRef(false);
  const told = useMemo(() => new Map(ALL.map((row) => [row.id, tell(row, now)])), [now]);
  const at = BANDS.findLastIndex(({ id }) => eraCount(id, now) > 0), open = (i: number): boolean => far || i <= at + 1;

  const go = (next: View): void => {
    const { clientWidth: w, clientHeight: h } = stage.current!, zoom = Math.min(1.5, Math.max(least(), next.zoom)), keep = (to: number, size: number, room: number): number => (size * zoom <= room ? (room - size * zoom) / 2 : Math.min(0, Math.max(room - size * zoom, to)));
    seen.current = { zoom, x: keep(next.x, WIDTH, w), y: keep(next.y, HEIGHT, h) }; setView(seen.current);
  };
  /** The whole tree, but on a phone that would be too small to see anything. */
  const least = (): number => Math.max(0.15, Math.min(0.5, stage.current!.clientWidth / WIDTH), stage.current!.clientWidth < 700 ? 0.3 : 0);
  const usual = (): number => Math.min(1, Math.max(0.84, stage.current!.clientHeight / HEIGHT));
  const zoomBy = (by: number, x = stage.current!.clientWidth / 2, y = stage.current!.clientHeight / 2): void => {
    const old = seen.current, zoom = Math.min(1.5, Math.max(least(), old.zoom * by)); moved.current = true;
    go({ zoom, x: x - ((x - old.x) * zoom) / old.zoom, y: y - ((y - old.y) * zoom) / old.zoom });
  };
  const showEra = (i: number): void => { moved.current = true; const zoom = Math.max(seen.current.zoom, usual()); go({ zoom, x: -BANDS[i]!.x * zoom, y: seen.current.y }); };
  const showOne = (id: string, always = false): void => {
    const place = PLACES.get(id), el = stage.current; if (!place || !el) return;
    const zoom = Math.max(seen.current.zoom, 0.84), { x, y } = seen.current, left = place.x * zoom + x, top = place.y * zoom + y;
    if (!always && zoom === seen.current.zoom && left > 8 && top > 8 && left + NODE.width * zoom < el.clientWidth - 8 && top + NODE.height * zoom < el.clientHeight - 8) return;
    go({ zoom, x: el.clientWidth / 2 - (place.x + NODE.width / 2) * zoom, y: el.clientHeight / 2 - (place.y + NODE.height / 2) * zoom });
  };
  // Opens on what they are learning, as near as the letters can be read.
  const first = (): void => {
    const zoom = usual(), { clientWidth: w } = stage.current!, place = focus ? PLACES.get(focus) : undefined;
    go({ zoom, x: 0, y: 0 });
    if (place && (place.x + NODE.width) * zoom > w) showOne(focus!, true);
    else if (place) go({ zoom, x: 0, y: (place.y + NODE.height) * zoom > stage.current!.clientHeight ? -(place.y - 90) * zoom : 0 });
  };
  useLayoutEffect(() => {
    first(); box.current?.focus({ preventScroll: true });
    const watch = new ResizeObserver(() => (moved.current ? go(seen.current) : first())); watch.observe(stage.current!);
    return () => watch.disconnect();
  }, []);
  // The card of a technology makes the tree smaller, and must not hide what was pressed.
  useLayoutEffect(() => { if (picked) { moved.current = true; go(seen.current); showOne(picked); } }, [picked]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => { if (event.key !== 'Escape') return; event.stopImmediatePropagation(); if (picked) { pick(undefined); box.current?.focus({ preventScroll: true }); } else onClose(); };
    addEventListener('keydown', onKey, true); return () => removeEventListener('keydown', onKey, true);
  }, [picked, onClose]);
  const fingers = useRef(new Map<number, { x: number; y: number }>()), pulled = useRef(0);
  useEffect(() => {
    const el = stage.current!, onWheel = (event: WheelEvent): void => {
      event.preventDefault(); const { left, top } = el.getBoundingClientRect();
      if (event.ctrlKey || Math.abs(event.deltaY) > Math.abs(event.deltaX)) zoomBy(Math.exp(-event.deltaY * 0.0015), event.clientX - left, event.clientY - top);
      else go({ ...seen.current, x: seen.current.x - event.deltaX });
    };
    el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel);
  }, []);
  const hold: JSX.PointerEventHandler<HTMLDivElement> = (event) => { fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.current.size === 1) pulled.current = 0; };
  const pull: JSX.PointerEventHandler<HTMLDivElement> = (event) => {
    const before = fingers.current.get(event.pointerId); if (!before) return;
    const two = [...fingers.current.values()], span = (): number => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a!.x - b!.x, a!.y - b!.y); }, was = two.length === 2 ? span() : 0;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const [dx, dy] = [event.clientX - before.x, event.clientY - before.y]; pulled.current += Math.abs(dx) + Math.abs(dy);
    if (pulled.current < 5) return;
    moved.current = true;
    // Only now, as a press that is held here never reaches the button below it.
    if (!stage.current!.hasPointerCapture(event.pointerId)) stage.current!.setPointerCapture(event.pointerId);
    if (two.length === 2) { const [a, b] = [...fingers.current.values()], { left, top } = stage.current!.getBoundingClientRect(); zoomBy(span() / was, (a!.x + b!.x) / 2 - left, (a!.y + b!.y) / 2 - top); }
    else go({ ...seen.current, x: seen.current.x + dx, y: seen.current.y + dy });
  };
  const drop: JSX.PointerEventHandler<HTMLDivElement> = (event) => void fingers.current.delete(event.pointerId);

  const way = WAYS.get(picked ?? ''), before = useMemo(() => (picked ? chain(way ? way.requires : picked, (id) => BY_ID.get(id)?.requires ?? []) : new Set<string>()), [picked]), after = useMemo(() => (picked && !way ? chain(picked, (id) => AFTER.get(id)!.map((row) => row.id)) : new Set<string>()), [picked]);
  if (way) before.add(way.requires);
  const mark = (id: string): string => (!picked ? '' : id === picked ? 'picked' : before.has(id) ? 'before' : after.has(id) ? 'after' : 'aside');
  const inView = (i: number): boolean => { const w = stage.current?.clientWidth ?? 1, band = BANDS[i]!, from = band.x * view.zoom + view.x, to = from + band.width * view.zoom; return Math.min(to, w) - Math.max(from, 0) > Math.min(w, to - from) * 0.4; };
  return (
    <div ref={box} class={`panel tree ${picked ? 'asking' : ''}`} role="dialog" aria-labelledby="treeTitle" tabIndex={-1}>
      <header>
        <div class="name"><h2 id="treeTitle">What your people know</h2><small>{KNOWN_OF(now)} of {ALL.length} technologies</small></div>
        <Priority session={session} />
        <button class="close" aria-label="Close the tree" onClick={onClose}>×</button>
        <nav aria-label="Eras">
          {BANDS.map(({ id, name, technologies }, i) => (
            <button key={id} class={inView(i) ? 'on' : ''} onClick={() => showEra(i)}>
              <b>{name}</b><span class="dots" aria-hidden="true"><i style={{ width: `${(eraCount(id, now) * 100) / technologies.length}%` }} /></span><small>{eraCount(id, now)} of {technologies.length}</small>
            </button>
          ))}
        </nav>
      </header>
      <div class="both">
        <div ref={stage} class={`stage ${view.zoom < 0.6 ? 'small' : ''}`} onPointerDown={hold} onPointerMove={pull} onPointerUp={drop} onPointerCancel={drop} onClick={({ target }) => { if (pulled.current < 5 && !(target as Element).closest('button')) pick(undefined); }}>
          <div class="board" style={{ width: px(WIDTH), height: px(HEIGHT), transform: `translate(${view.x}px,${view.y}px) scale(${view.zoom})`, '--zoom': view.zoom }}>
            {BANDS.map((band, i) => <Era key={band.id} band={band} now={now} open={open(i)} next={i === at + 1} />)}
            <svg class="lines" width={WIDTH} height={HEIGHT} aria-hidden="true">
              {LINES.filter(({ to }) => open(BANDS.findIndex(({ id }) => id === BY_ID.get(to)!.era))).map(({ from, to, d }) => {
                const lit = picked && ((to === picked || before.has(to)) && before.has(from) ? 'before' : (from === picked || after.has(from)) && after.has(to) ? 'after' : 'aside');
                return <path key={`${from} ${to}`} d={d} class={`${lit || ''} ${now.known.includes(from) ? 'from' : ''}`} />;
              })}
            </svg>
            {BANDS.flatMap((band, i) => (open(i) ? band.technologies : [])).map((row) => {
              const { standing, short, percent } = told.get(row.id)!, { x, y } = PLACES.get(row.id)!;
              return (
                <button key={row.id} data-id={row.id} class={`tech ${standing} ${mark(row.id)} ${row.branch}`} style={{ ...spot({ x, y }), ...(percent !== undefined && { '--done': `${percent}%` }) }} aria-pressed={picked === row.id} aria-label={`${nice(row.name)}. ${short}`} onFocus={({ currentTarget }) => currentTarget.matches(':focus-visible') && showOne(row.id)} onClick={() => pulled.current < 5 && pick(picked === row.id ? undefined : row.id)}>
                  <i><Icon kind={kindOf(row.effectTypes)} /></i><b class={row.name.length > 20 ? 'long' : ''}>{row.signature && <em title="Opens its era">★</em>}{nice(row.name)}</b><small>{short}</small>
                  {standing === 'known' && <span class="tick" aria-hidden="true">✓</span>}
                </button>
              );
            })}
            {BANDS.flatMap((band, i) => (open(i) ? band.ways : [])).map(({ id, name, kind }) => (
              <button key={id} data-id={id} class={`tech way ${mark(id)}`} style={spot(PLACES.get(id)!)} aria-pressed={picked === id} onFocus={({ currentTarget }) => currentTarget.matches(':focus-visible') && showOne(id)} onClick={() => pulled.current < 5 && pick(picked === id ? undefined : id)}>
                <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-7M12 14 5 5M12 14l7-9M5 10V5h5M14 5h5v5" /></svg></i><b>{name}</b><small>{KIND.get(kind)!.name}</small>
              </button>
            ))}
          </div>
        </div>
        {picked && <Card key={picked} id={picked} way={way} told={told.get(picked)} now={now} people={people} onPick={pick} onClose={() => pick(undefined)} />}
      </div>
      <footer><div class="key" aria-label="What the colours mean"><span class="known">Known</span><span class="learning">Learning</span><span class="next">Next</span><span class="open">Could learn</span><span class="blocked">Goods not nearby</span><span class="locked">Something else first</span></div><div class="zooms" role="group" aria-label="Zoom"><button aria-label="Closer" onClick={() => zoomBy(1.3)}>+</button><button aria-label="Farther" onClick={() => zoomBy(1 / 1.3)}>−</button><button class="whole" onClick={() => { moved.current = true; go({ x: 0, y: 0, zoom: 0 }); }}>Whole tree</button></div></footer>
    </div>
  );
}

function Era({ band: { id, name, x, width, opener, asks, technologies }, now, open, next }: { band: Band; now: Tried; open: boolean; next: boolean }) {
  const last = eraBefore(id), have = last ? Math.min(TO_OPEN, eraCount(last.id, now)) : 0, builds = technologies.some(({ offered }) => offered);
  return (
    <section class={`era-band ${open ? '' : 'hidden'}`} style={{ left: px(x), width: px(width), height: px(HEIGHT) }}>
      <h3>{name} era</h3>
      <p>{!opener ? 'Where every people begins' : next ? <><span class="six" aria-hidden="true">{Array.from({ length: TO_OPEN }, (_, i) => <i key={i} class={i < have ? 'on' : ''} />)}</span>{`${have} of ${TO_OPEN} ${last!.name} technologies, then ${nice(opener.name)}`}</> : open ? `Opens with ${nice(opener.name)}` : `Shows when the ${last!.name} era opens`}{!builds && open && <em>Comes later</em>}</p>
      {open && BRANCHES.map((branch, i) => <small key={branch} style={{ top: px(LANES[i]! - 20) }}>{BRANCH_NAMES[branch]}</small>)}
      {open && asks && <small class="asks" style={{ top: px(WAYS_AT - 22) }}>Crossroads · {asks}</small>}
    </section>
  );
}

function Priority({ session }: { session: SessionView }) {
  const [full, setFull] = useState(false), { guidance } = session.getState(), [level, setLevel] = useState<FocusLevel>(guidance.focus.technology);
  const set = (to: FocusLevel): void => { const command = { type: 'SetFocus', area: 'technology', level: to } as const; if (checkCommand(command, guidance)) return setFull(true); setFull(false); session.send(command); setLevel(to); };
  return <div class="priority"><span>{full ? 'Two areas are already High' : 'Technology priority'}</span><div class="seg" role="group" aria-label="Technology priority">{FOCUS_LEVELS.map((one) => <button key={one} class={one === level ? 'on' : ''} aria-pressed={one === level} onClick={() => set(one)}>{LEVELS[one]}</button>)}</div></div>;
}

function Card({ id, way, told, now, people, onPick, onClose }: { id: string; way: Way | undefined; told: Told | undefined; now: Tried; people: number; onPick: (id: string) => void; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null); useShowMore(list);
  const row = BY_ID.get(id), links = (ids: readonly string[]) => <div class="links">{ids.map((one) => <button key={one} onClick={() => onPick(one)}>{now.known.includes(one) && <span aria-hidden="true">✓ </span>}{nice(BY_ID.get(one)!.name)}</button>)}</div>;
  if (way) {
    const { name, kind, requires, land, effect, amount, needs } = way, other = BANDS.find((band) => band.id === way.era)!.ways.filter((one) => one !== way);
    return (
      <aside class="ask" aria-label={name}><div ref={list}>
        <div class="title"><b>{name}</b><button class="close" aria-label="Close" onClick={onClose}>×</button></div><p class="what">{effect.replace('{n}', String(amount))}.</p><span class="tag">A way · {KIND.get(kind)!.name}</span>
        <div class="why"><b>You choose this one yourself.</b><p>At a crossroads your people follow one way, and the other closes. This one closes {other.map((one) => one.name).join(', ')}.</p></div>
        <h3>Opens with</h3>{links([requires])}<h3>Costs</h3><p>{big(thing(needs))}, and research</p><h3>Half again as strong with</h3><p>{big(thing(land))} on your land, or from trade</p><p class="note">Crossroads come with the Bronze era.</p>
      </div></aside>
    );
  }
  if (!row || !told) return null;
  const makes = DESIGN.recipes.filter(({ technology }) => technology === id).map(({ makes: good }) => big(thing(good))), builds = DESIGN.buildings.filter(({ technology }) => technology === id).map(({ name }) => nice(name)), era = DESIGN.eras.find((one) => one.id === row.era)!, leads = AFTER.get(id)!.map((one) => one.id), cost = number(row.research), known = told.standing === 'known';
  const opens = [...new Set([...builds, ...makes])];
  return (
    <aside class="ask" aria-label={nice(row.name)}><div ref={list}>
      <div class="title"><b>{nice(row.name)}</b><button class="close" aria-label="Close" onClick={onClose}>×</button></div>
      <p class="what">{does(row)}</p><span class="tag">{era.name} era · {BRANCH_NAMES[row.branch]}</span>
      <div class={`why ${told.standing}`}>
        <span class="av" aria-hidden="true">S</span><small>Would your people pick it?</small><b>{told.answer}</b>
        {told.percent !== undefined && <div class="prog" role="img" aria-label={`${told.percent}% done`}><div style={{ width: `${told.percent}%` }} /></div>}
        {told.more && <p>{told.more}</p>}
        {told.reasons.length > 0 && <ul>{told.reasons.map(({ ok, text, part }) => <li key={text} class={part ? 'part' : ok ? 'ok' : 'no'}><span aria-label={part ? 'Partly' : ok ? 'Yes' : 'No'}>{part ? '○' : ok ? '✓' : '✕'}</span>{text}</li>)}</ul>}
      </div>
      {!known && <><h3>Costs</h3><p>{row.needs.length ? `${price(row)}, used up when they begin` : row.needsRegion ? 'No goods, but land on another continent' : 'No goods'}</p><p>{cost} research{told.standing === 'learning' || !row.offered ? '' : `, about ${Math.ceil(cost / now.perDay)} days with your ${people} people`}</p></>}
      {row.requires.length > 0 && <><h3>Builds on</h3>{links(row.requires)}</>}
      {row.signature && <p class="note">It opens its era, and also takes {TO_OPEN} technologies of the era before.</p>}
      {opens.length > 0 && <><h3>{known ? 'Gave them' : 'Gives them'}</h3><p>{opens.join(', ')}</p></>}
      {leads.length > 0 && <><h3>Leads to</h3>{links(leads)}</>}
      {!known && row.offered && told.standing !== 'learning' && <button class="btn order" disabled title="Comes later">Ask them to learn this · comes later</button>}
    </div></aside>
  );
}
