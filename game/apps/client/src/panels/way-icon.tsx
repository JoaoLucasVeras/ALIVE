import type { WayToWin } from '@alive/sim';
import type { ComponentChildren } from 'preact';

const SHADOW = 'var(--shadow)';
const STONE = 'var(--mountain)';

/** The four drawings of mockup 0.5: a home, a book, the council's stones, and crossed spears. */
const DRAWINGS: Readonly<Record<WayToWin, ComponentChildren>> = {
  prosperity: (
    <>
      <ellipse cx="15" cy="24" rx="11" ry="2.6" fill={SHADOW} />
      <path d="M6 13h16v10H6z" fill="var(--wall)" />
      <path d="M3.5 14 14 4l10.5 10z" fill="var(--roof)" />
      <path d="M12 17h4v6h-4z" fill="var(--roof2)" />
    </>
  ),
  knowledge: (
    <>
      <ellipse cx="15" cy="24" rx="11" ry="2.4" fill={SHADOW} />
      <path d="M14 8C11 5.5 7 5.5 4 6.5v15c3-1 7-1 10 1.5z" fill="var(--wall)" />
      <path d="M14 8c3-2.5 7-2.5 10-1.5v15c-3-1-7-1-10 1.5z" fill="var(--field)" />
      <path
        d="M6.5 10.5c2-.4 3.5-.2 5 .6M6.5 14c2-.4 3.5-.2 5 .6M16.5 11.1c1.5-.8 3-1 5-.6M16.5 14.6c1.5-.8 3-1 5-.6"
        stroke="var(--roof2)"
        stroke-width="1.3"
        fill="none"
      />
    </>
  ),
  influence: (
    <>
      <ellipse cx="15" cy="24" rx="12" ry="2.6" fill={SHADOW} />
      <path d="M3 23V12l3-2 2.5 2v11zM19.5 23V12l3-2 2.5 2v11z" fill={STONE} />
      <path d="M10.5 23V8l3.5-3 3.5 3v15z" fill={STONE} />
      <path d="M14 5l3.5 3v15H14z" fill={SHADOW} />
    </>
  ),
  conquest: (
    <>
      <path
        d="M5 24 22 6M23 24 6 6"
        stroke="var(--roof2)"
        stroke-width="2.2"
        stroke-linecap="round"
      />
      <path d="m25 3-1 6-5-4.5zM3 3l1 6 5-4.5z" fill="var(--muted)" />
      <circle
        cx="14"
        cy="16"
        r="5.5"
        fill="var(--accent)"
        stroke="var(--roof2)"
        stroke-width="1.3"
      />
      <circle cx="14" cy="16" r="1.6" fill="var(--wall)" />
    </>
  ),
};

export function WayIcon({ way }: { way: WayToWin }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      {DRAWINGS[way]}
    </svg>
  );
}
