import { useEffect, useRef, useState } from 'preact/hooks';
import type { Box, ZoomLevel } from '../render/camera.ts';

/** What the small map needs from the large one. */
export interface MapControl {
  /** Draws the small map on this canvas from now on. */
  showOn(canvas: HTMLCanvasElement): void;
  /**
   * Moves the large map to a point on the small one, from 0 to 1 across and down. It glides there
   * after a click, and follows at once while the pointer is dragged.
   */
  goTo(across: number, down: number, dragged: boolean): void;
  /** Glides to a region. */
  showRegion(id: number): void;
  /** Moves a region out from behind a panel. Does nothing where it is not behind it. */
  uncover(id: number, panel: Box): void;
  level(): ZoomLevel;
  setLevel(level: ZoomLevel): void;
  onLevelChange(listener: (level: ZoomLevel) => void): void;
}

const LEVELS: ZoomLevel[] = ['Strategic', 'Regional', 'Close'];

/** Pixels that the pointer may move during a click. */
const STILL = 4;

export function SmallMap({ map }: { map: MapControl }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [level, setLevel] = useState(map.level());
  useEffect(() => {
    if (canvas.current) map.showOn(canvas.current);
    map.onLevelChange(setLevel);
  }, [map]);
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const go = ({ clientX, clientY }: PointerEvent, dragged: boolean): void => {
    if (!canvas.current) return;
    const box = canvas.current.getBoundingClientRect();
    map.goTo((clientX - box.left) / box.width, (clientY - box.top) / box.height, dragged);
  };
  const press = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    pressed.current = { x: event.clientX, y: event.clientY };
    go(event, false);
  };
  const drag = (event: PointerEvent): void => {
    if (event.buttons === 0) pressed.current = null;
    const from = pressed.current;
    if (!from) return;
    // A hand is never quite still while it clicks.
    if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < STILL) return;
    pressed.current = { x: -Infinity, y: -Infinity };
    go(event, true);
  };
  return (
    <div class="panel mini" role="region" aria-label="Small map">
      <canvas
        ref={canvas}
        role="img"
        aria-label="The whole land. Click to move there."
        onPointerDown={press}
        onPointerMove={drag}
      />
      <div class="zoombar">
        <span class="note">{level} view</span>
        <div class="seg" role="group" aria-label="Zoom">
          {LEVELS.map((name) => (
            <button
              key={name}
              class={name === level ? 'on' : ''}
              aria-pressed={name === level}
              onClick={() => map.setLevel(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
