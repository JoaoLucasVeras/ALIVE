import { useLayoutEffect } from 'preact/hooks';

/** Fades the panel's lower edge while there is more below it. */
export function useShowMore(panel: { current: HTMLDivElement | null }): void {
  // Runs after every change of the panel, as its height may be another one then.
  useLayoutEffect(() => {
    const box = panel.current;
    if (!box) return;
    const look = (): void => {
      const below = box.scrollHeight - box.clientHeight - box.scrollTop > 6;
      box.classList.toggle('below', below);
    };
    look();
    box.addEventListener('scroll', look);
    addEventListener('resize', look);
    return () => {
      box.removeEventListener('scroll', look);
      removeEventListener('resize', look);
    };
  });
}
