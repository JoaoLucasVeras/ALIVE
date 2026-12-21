import { useEffect, useRef, useState } from 'preact/hooks';
import type { ZoomLevel } from '../render/camera.ts';

/** What the small map needs from the large one. */
export interface MapControl {
  /** Draws the small map on this canvas from now on. */
  showOn(canvas: HTMLCanvasElement): void;
  /** Moves the large map to a point on the small one, from 0 to 1 across and down. */
  goTo(across: number, down: number): void;
  level(): ZoomLevel;
  setLevel(level: ZoomLevel): void;
  onLevelChange(listener: (level: ZoomLevel) => void): void;
}

const LEVELS: ZoomLevel[] = ['Strategic', 'Regional', 'Close'];

export function SmallMap({ map }: { map: MapControl }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [level, setLevel] = useState(map.level());
  useEffect(() => {
    if (canvas.current) map.showOn(canvas.current);
    map.onLevelChange(setLevel);
  }, [map]);
  const go = (event: PointerEvent): void => {
    if (!canvas.current || event.buttons === 0) return;
    const box = canvas.current.getBoundingClientRect();
    map.goTo((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  };
  return (
    <div class="panel mini" role="region" aria-label="Small map">
      <canvas
        ref={canvas}
        width="400"
        height="280"
        role="img"
        aria-label="The whole land. Click to move there."
        onPointerDown={go}
        onPointerMove={go}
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
