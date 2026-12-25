import { useEffect, useState } from 'preact/hooks';
import type { Selection } from '../session/selection.ts';

/** What the player picked and points at, kept up to date. */
export function useSelection<Part>(selection: Selection, pick: (from: Selection) => Part): Part {
  const [part, setPart] = useState(() => pick(selection));
  useEffect(() => {
    // In a function, because a part could be one itself.
    const read = (): void => setPart(() => pick(selection));
    read();
    return selection.subscribe(read);
  }, [selection]);
  return part;
}
