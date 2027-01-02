import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { sameData } from '../session/same-data.ts';
import { fitBoxes } from './fit-boxes.ts';

export interface Box {
  id: string;
  /** Any colour of a style sheet. */
  colour: string;
  /** Explains it when the mouse rests on it. */
  title?: string;
  /** Orange, and the last to go when there is little room. */
  warning?: boolean;
  content: ComponentChildren;
  /** Makes it a button that opens and closes something. */
  opens?: { name: string; open: boolean; toggle: () => void };
}

/** Space between two boxes, as in `panels.css`. */
const GAP = 6;

/** The boxes that fit, and a button that opens the others. */
export function BoxRow({ boxes }: { boxes: readonly Box[] }) {
  const row = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState<boolean[]>([]);
  const [open, setOpen] = useState(false);

  // Boxes that do not fit stay in the row unseen, so all of them can be measured.
  const warnings = useRef<boolean[]>([]);
  warnings.current = boxes.map(({ warning = false }) => warning);
  const measure = (): void => {
    if (!row.current || !button.current) return;
    const sizes = [...row.current.children].map((box, i) => ({
      width: box.getBoundingClientRect().width,
      urgent: warnings.current[i] ?? false,
    }));
    const more = button.current.getBoundingClientRect().width;
    const fits = fitBoxes(sizes, row.current.parentElement?.clientWidth ?? 0, { gap: GAP, more });
    setShown((before) => (sameData(before, fits) ? before : fits));
  };
  useLayoutEffect(measure);
  useEffect(() => {
    // The window can change size, and the letters can arrive late.
    const watch = new ResizeObserver(measure);
    if (row.current?.parentElement) watch.observe(row.current.parentElement);
    document.fonts.addEventListener('loadingdone', measure);
    return () => {
      watch.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
    };
  }, []);

  const rest = boxes.filter((_, i) => shown[i] === false);
  // At once, so a quick Esc already closes the list.
  useLayoutEffect(() => {
    if (!open) return;
    if (rest.length === 0) return setOpen(false);
    const onPress = ({ target }: PointerEvent): void => {
      if (target instanceof Node && !row.current?.parentElement?.contains(target)) setOpen(false);
    };
    // First, before the key clears what is picked on the map.
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      setOpen(false);
      button.current?.focus();
    };
    addEventListener('pointerdown', onPress, true);
    addEventListener('keydown', onKey, true);
    return () => {
      removeEventListener('pointerdown', onPress, true);
      removeEventListener('keydown', onKey, true);
    };
  }, [open, rest.length === 0]);

  const draw = ({ id, colour, title, warning, content, opens }: Box, unseen = false) => {
    const inside = (
      <>
        <i style={{ background: colour }} />
        {content}
      </>
    );
    if (!opens) {
      return (
        <div key={id} class={`${warning ? 'low' : ''} ${unseen ? 'unseen' : ''}`} title={title}>
          {inside}
        </div>
      );
    }
    const press = (): void => {
      setOpen(false);
      opens.toggle();
    };
    return (
      <button
        key={id}
        class={`${opens.name} ${unseen ? 'unseen' : ''}`}
        title={title}
        aria-expanded={opens.open}
        onClick={press}
      >
        {inside}
      </button>
    );
  };
  return (
    <div class="boxes">
      <div ref={row} class="res" role="group" aria-label="People, stores and research">
        {boxes.map((box, i) => draw(box, shown[i] === false))}
      </div>
      <button
        ref={button}
        class={`more ${rest.length === 0 ? 'unseen' : ''}`}
        aria-expanded={open}
        aria-label={`${rest.length} more`}
        onClick={() => setOpen(!open)}
      >
        +{rest.length}
      </button>
      {open && rest.length > 0 && (
        <div class="res rest" role="group" aria-label="The rest">
          {rest.map((box) => draw(box))}
        </div>
      )}
    </div>
  );
}
