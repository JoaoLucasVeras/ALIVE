// What the game's own drawing asks this page: is it dry here, or under water?
import { luckOf } from '../../../../game/apps/client/src/render/dress.ts';

export interface Now {
  /** How dry the land is, from 0 to 1, and whether a place lies in the dry land. */
  dry: number;
  inDryLand: (x: number, y: number) => boolean;
  /** Whether flood water, or the soil it left, covers a place. */
  isUnder: (x: number, y: number) => boolean;
  /** The water has gone and left its soil. */
  rich: boolean;
}
export const NOW: Now = { dry: 0, inDryLand: () => false, isUnder: () => false, rich: false };
export const isWet = (x: number, y: number): boolean => !NOW.rich && NOW.isUnder(x, y);

const CHANGES = /^(?:warm:)?(leafyA|leafyB|leafyC|firA|firB|berryBush|grass|reeds|field|hillA|hillB|hillC)$/;
/** Each plant dries at its own time, so that the land turns bit by bit. */
export function hardName<Name extends string>(name: Name, x: number, y: number): Name {
  const [, plain] = CHANGES.exec(name) ?? [];
  if (!plain) return name;
  if (NOW.dry > 0 && NOW.inDryLand(x, y) && luckOf(Math.round(x), Math.round(y), 62) < NOW.dry) return `dry:${plain}` as Name;
  if (plain.startsWith('hill') || !NOW.isUnder(x, y)) return name;
  return (NOW.rich ? (plain === 'grass' || plain === 'field' ? `rich:${plain}` : name) : `wet:${plain}`) as Name;
}
