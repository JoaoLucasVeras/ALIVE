/** The version of the game this code belongs to. A test keeps it equal to `package.json`. */
export const GAME_VERSION = '0.2.0';

/** Below zero when `a` came before `b`, zero when they are the same, above zero otherwise. */
export function compareVersions(a: string, b: string): number {
  const [left, right] = [a.split('.').map(Number), b.split('.').map(Number)];
  const place = left.findIndex((part, i) => part !== right[i]);
  return place < 0 ? 0 : (left[place] ?? 0) - (right[place] ?? 0);
}
