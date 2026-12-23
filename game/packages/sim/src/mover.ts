/** Somebody on the way over the map. The step that sends them adds their route, and more kinds. */
export interface Mover {
  id: number;
  civ: number;
  kind: 'scout';
  /** Where they are now. */
  region: number;
}
