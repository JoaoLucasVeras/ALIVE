import type { Camera } from './camera.ts';

const KEY_PAN_SPEED = 700; // screen pixels a second
const KEY_ZOOM_STEP = 1.25;
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * Connects the mouse, touch and keyboard to the camera, until the `signal`. Call the result once a
 * frame.
 */
export function connectCameraInput(
  element: HTMLElement,
  camera: Camera,
  signal: AbortSignal,
): (seconds: number) => void {
  const fingers = new Map<number, { x: number; y: number }>();
  const held = new Set<string>();

  const local = (event: MouseEvent): { x: number; y: number } => {
    const box = element.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  /** The middle of all fingers, and how far the first two are apart. */
  const grip = (): { x: number; y: number; spread: number } => {
    const [a, b = a] = [...fingers.values()];
    if (!a || !b) return { x: 0, y: 0, spread: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  element.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      element.setPointerCapture(event.pointerId);
      fingers.set(event.pointerId, local(event));
      camera.stopZoom();
      camera.stopGlide();
      element.classList.add('dragging');
    },
    { signal },
  );
  element.addEventListener(
    'pointermove',
    (event) => {
      if (!fingers.has(event.pointerId)) return;
      const before = grip();
      fingers.set(event.pointerId, local(event));
      const after = grip();
      camera.dragBy(after.x - before.x, after.y - before.y);
      if (before.spread > 0 && after.spread > 0) {
        camera.zoomTo((camera.zoom * after.spread) / before.spread, after.x, after.y);
      }
    },
    { signal },
  );
  const release = (event: PointerEvent): void => {
    fingers.delete(event.pointerId);
    if (fingers.size === 0) element.classList.remove('dragging');
  };
  element.addEventListener('pointerup', release, { signal });
  element.addEventListener('pointercancel', release, { signal });

  element.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      // Some mice report lines or pages instead of pixels.
      const pixels = event.deltaY * ([1, 33, 400][event.deltaMode] ?? 1);
      const { x, y } = local(event);
      camera.zoomBy(Math.exp(-pixels * 0.0015), x, y);
    },
    { passive: false, signal },
  );

  addEventListener(
    'keydown',
    (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      if (event.key in ARROWS) held.add(event.key);
      else if (event.key === '+' || event.key === '=') camera.zoomBy(KEY_ZOOM_STEP);
      else if (event.key === '-' || event.key === '_') camera.zoomBy(1 / KEY_ZOOM_STEP);
      else return;
      event.preventDefault();
    },
    { signal },
  );
  addEventListener('keyup', (event) => held.delete(event.key), { signal });
  // A key let go in another window would otherwise stay held.
  addEventListener('blur', () => held.clear(), { signal });

  return (seconds) => {
    for (const key of held) {
      const [x, y] = ARROWS[key] ?? [0, 0];
      camera.dragBy(x * KEY_PAN_SPEED * seconds, y * KEY_PAN_SPEED * seconds);
    }
    camera.update(seconds);
  };
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement && target.matches('input, textarea, select, [contenteditable]')
  );
}
