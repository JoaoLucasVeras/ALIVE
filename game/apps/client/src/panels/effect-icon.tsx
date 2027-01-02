// One small drawing for each kind of effect in the design data, so a new technology needs no drawing of its own.
export const DRAWN: Readonly<Record<string, string>> = {
  yield:
    'M12 21V9M12 13c-4 0-6-2-6-5 4 0 6 2 6 5zM12 10c0-4 2-6 6-6 0 4-2 6-6 6zM12 18c3.500 0 5.500-1.500 6-4-4 0-6 1.500-6 4z',
  recipe: 'M4 8h9v4H4zM8.500 12v8M13 10h3c2 0 3 1 4 3M13 20h7',
  building: 'M3.500 12 12 4.500 20.500 12M6 10.500V20h12v-9.500M10 20v-5.500h4V20',
  reveal:
    'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.200a2.800 2.800 0 1 0 .01 0z',
  land: 'M2.500 19 9 7l4 7 2.500-4 6 9zM17.500 3.800a1.700 1.700 0 1 0 .01 0z',
  storage:
    'M8 4h8M9 4v3c-3 1.500-4 4-4 7 0 4 2.500 6 7 6s7-2 7-6c0-3-1-5.500-4-7V4M5.500 12.500h13',
  learn:
    'M12 7c-2-1.700-5-2-8.500-2v13c3.500 0 6.500.300 8.500 2 2-1.700 5-2 8.500-2V5C17 5 14 5.300 12 7zM12 7v13',
  environment: 'M12 21v-6M12 3 6 11h3l-4 5h14l-4-5h3z',
  fewer: 'M5 7h14M7 12h10M10 17h4',
  move: 'M12 4a8 8 0 1 0 .01 0zM12 10a2 2 0 1 0 .01 0zM12 4v6M12 14v6M4 12h6M14 12h6',
  growth:
    'M9 5a2.500 2.500 0 1 0 .01 0zM4.500 20v-3.500c0-3 2-4.500 4.500-4.500s4.500 1.500 4.500 4.500V20M17 9.500a1.800 1.800 0 1 0 .01 0zM16.500 20h3v-3c0-1.800-1-2.800-2.500-2.800',
  influence: 'M6 21V3.500M6 4.500h12l-3 4 3 4H6',
  victory:
    'm12 3.500 2.600 5.600 6 .700-4.500 4.100 1.200 6L12 16.900 6.700 19.900l1.200-6L3.400 9.800l6-.700z',
};
export function EffectIcon({ kind }: { kind: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={DRAWN[kind] ?? DRAWN['recipe']} />
    </svg>
  );
}
/** The first thing a technology does that says most about it. */
const FIRST = [
  'victory',
  'building',
  'land',
  'reveal',
  'move',
  'learn',
  'storage',
  'yield',
  'influence',
  'environment',
  'growth',
  'fewer',
  'recipe',
];
export const mainEffect = (types: readonly string[]): string =>
  FIRST.find((type) => types.includes(type)) ?? 'recipe';
