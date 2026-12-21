/**
 * A trial of a faster fingerprint, to learn what a large world would need. It mixes every number
 * directly. Unlike `hashWorld`, it does not check that the data follows the determinism rules.
 */
export function quickHash(value: unknown): string {
  const state = [0x811c9dc5, 0x1000193];
  mix(state, value);
  return state.map((part) => (part >>> 0).toString(16).padStart(8, '0')).join('');
}

function mix(state: number[], value: unknown): void {
  if (typeof value === 'number') {
    mixWord(state, value | 0);
    // Whole numbers go beyond 32 bits.
    if (value > 0x7fffffff || value < -0x80000000) mixWord(state, Math.floor(value / 2 ** 32));
  } else if (typeof value === 'string') {
    mixWord(state, value.length);
    for (let i = 0; i < value.length; i++) mixWord(state, value.charCodeAt(i));
  } else if (Array.isArray(value)) {
    mixWord(state, value.length);
    for (const item of value) mix(state, item);
  } else if (typeof value === 'object' && value !== null) {
    for (const key of Object.keys(value)) {
      mixWord(state, key.length);
      mix(state, (value as Record<string, unknown>)[key]);
    }
  } else {
    mixWord(state, value === true ? 1 : value === false ? 2 : 3);
  }
}

function mixWord(state: number[], word: number): void {
  const a = Math.imul((state[0] ?? 0) ^ word, 0x01000193);
  state[0] = a ^ (a >>> 15);
  state[1] = Math.imul((state[1] ?? 0) + word, 0x9e3779b1) ^ (a >>> 7);
}
