import type { RefObject, TargetedPointerEvent } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { BANDS, BOX, HEIGHT, PLACES, WIDTH } from './tree-layout.ts';

/** Where the tree lies on the screen, in points, and how large. */
export interface TreeView {
  x: number;
  y: number;
  zoom: number;
}
/** From here on the letters can be read well. */
const READABLE = 0.84;
const CLOSEST = 1.5;
/** A finger that moves less than this has pressed, not pulled. */
const PRESS = 5;

const held = (to: number, size: number, room: number): number =>
  size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, to));

/** Moves and zooms the tree with the mouse, the fingers and buttons. Opens on `focus`. */
export function useTreeView(stage: RefObject<HTMLDivElement | null>, focus: string | undefined) {
  const [view, setView] = useState<TreeView>({ x: 0, y: 0, zoom: 1 });
  /** The same, at once, for several moves between two drawings. */
  const now = useRef(view);
  /** Until the player moves it, the tree opens anew when the window changes. */
  const touched = useRef(false);
  const room = (): { width: number; height: number } => ({
    width: stage.current?.clientWidth ?? 1,
    height: stage.current?.clientHeight ?? 1,
  });
  /** The whole tree, but on a phone that would be too small to see anything. */
  const farthest = (): number => {
    const { width } = room();
    return width < 700 ? 0.3 : Math.min(0.5, width / WIDTH);
  };
  const usual = (): number => Math.min(1, Math.max(READABLE, room().height / HEIGHT));
  const allowed = (zoom: number): number => Math.min(CLOSEST, Math.max(farthest(), zoom));

  const go = (to: TreeView): void => {
    const { width, height } = room();
    const zoom = allowed(to.zoom);
    const x = held(to.x, WIDTH * zoom, width);
    const y = held(to.y, HEIGHT * zoom, height);
    const before = now.current;
    if (before.x === x && before.y === y && before.zoom === zoom) return;
    now.current = { x, y, zoom };
    setView(now.current);
  };
  /** Zooms around a point of the stage, or around its middle. */
  const zoomBy = (by: number, point?: { x: number; y: number }): void => {
    touched.current = true;
    const { width, height } = room();
    const { x, y } = point ?? { x: width / 2, y: height / 2 };
    const old = now.current;
    const zoom = allowed(old.zoom * by);
    const grow = zoom / old.zoom;
    go({ zoom, x: x - (x - old.x) * grow, y: y - (y - old.y) * grow });
  };
  /** Brings a box to the middle, unless it can be seen and read already. */
  const show = (id: string, always = false): void => {
    const place = PLACES.get(id);
    if (!place) return;
    const { width, height } = room();
    const { x, y, zoom: before } = now.current;
    const zoom = Math.max(before, READABLE);
    const [left, top] = [place.x * zoom + x, place.y * zoom + y];
    const [right, bottom] = [left + BOX.width * zoom, top + BOX.height * zoom];
    const seen = left > 8 && top > 8 && right < width - 8 && bottom < height - 8;
    if (seen && zoom === before && !always) return;
    go({
      zoom,
      x: width / 2 - (place.x + BOX.width / 2) * zoom,
      y: height / 2 - (place.y + BOX.height / 2) * zoom,
    });
  };
  const showEra = (index: number): void => {
    touched.current = true;
    const zoom = Math.max(now.current.zoom, usual());
    go({ zoom, x: -(BANDS[index]?.x ?? 0) * zoom, y: now.current.y });
  };
  const showAll = (): void => {
    touched.current = true;
    go({ x: 0, y: 0, zoom: 0 });
  };
  const begin = (): void => {
    const zoom = usual();
    const { width, height } = room();
    const place = PLACES.get(focus ?? '');
    go({ x: 0, y: 0, zoom });
    if (!focus || !place) return;
    if ((place.x + BOX.width) * zoom > width) show(focus, true);
    else if ((place.y + BOX.height) * zoom > height) go({ x: 0, y: -(place.y - 90) * zoom, zoom });
  };

  useLayoutEffect(() => {
    const box = stage.current;
    if (!box) return;
    begin();
    const watch = new ResizeObserver(() => (touched.current ? go(now.current) : begin()));
    watch.observe(box);
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      const { deltaX, deltaY, ctrlKey, clientX, clientY } = event;
      const { left, top } = box.getBoundingClientRect();
      if (ctrlKey || Math.abs(deltaY) > Math.abs(deltaX)) {
        zoomBy(Math.exp(-deltaY * 0.0015), { x: clientX - left, y: clientY - top });
      } else {
        touched.current = true;
        go({ ...now.current, x: now.current.x - deltaX });
      }
    };
    // Not with `onWheel`, as the page must not scroll or zoom as well.
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      watch.disconnect();
      box.removeEventListener('wheel', onWheel);
    };
  }, []);

  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pulled = useRef(0);
  const spread = (): { length: number; x: number; y: number } | undefined => {
    const [a, b] = [...fingers.current.values()];
    if (!a || !b) return undefined;
    return { length: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const pull = (event: TargetedPointerEvent<HTMLDivElement>): void => {
    const before = fingers.current.get(event.pointerId);
    const box = stage.current;
    if (!before || !box) return;
    const was = spread();
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const [dx, dy] = [event.clientX - before.x, event.clientY - before.y];
    pulled.current += Math.abs(dx) + Math.abs(dy);
    if (pulled.current < PRESS) return;
    touched.current = true;
    // Only now, as a press that is held here never reaches the button below it.
    if (!box.hasPointerCapture(event.pointerId)) box.setPointerCapture(event.pointerId);
    const is = spread();
    if (was && is) {
      const { left, top } = box.getBoundingClientRect();
      zoomBy(is.length / Math.max(1, was.length), { x: is.x - left, y: is.y - top });
    } else {
      go({ ...now.current, x: now.current.x + dx, y: now.current.y + dy });
    }
  };
  const drop = (event: TargetedPointerEvent<HTMLDivElement>): void =>
    void fingers.current.delete(event.pointerId);
  useEffect(() => () => fingers.current.clear(), []);

  return {
    view,
    show,
    showEra,
    showAll,
    zoomBy,
    /** Keeps the tree where it is after the stage changed its size. */
    stay: (): void => {
      touched.current = true;
      go(now.current);
    },
    /** False for the end of a pull, which must not press what lies below it. */
    isPress: (): boolean => pulled.current < PRESS,
    /** Whether an era fills a good part of the stage. */
    isInView: (index: number): boolean => {
      const { width } = room();
      const band = BANDS[index];
      if (!band) return false;
      const from = band.x * view.zoom + view.x;
      const to = from + band.width * view.zoom;
      return Math.min(to, width) - Math.max(from, 0) > Math.min(width, to - from) * 0.4;
    },
    hands: {
      onPointerDown: (event: TargetedPointerEvent<HTMLDivElement>): void => {
        fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (fingers.current.size === 1) pulled.current = 0;
      },
      onPointerMove: pull,
      onPointerUp: drop,
      onPointerCancel: drop,
    },
  };
}
