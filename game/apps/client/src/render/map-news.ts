import { prepareCourses } from './road-course.ts';
import type { SampleMap } from './sample-map.ts';

/** How long finding the way of roads may take in one picture. A picture lasts 16. */
const ROADS_MS = 3;

/**
 * Hands a changed map to the drawings once the way of its roads is known. That takes a few
 * milliseconds for each road, so it is spread over several pictures. Until then the old map stays.
 */
export class MapNews {
  #waiting: SampleMap | undefined;
  #show: (map: SampleMap) => void;

  constructor(show: (map: SampleMap) => void) {
    this.#show = show;
  }

  /** Takes a newer map. It takes the place of one that still waits. */
  take(map: SampleMap): void {
    this.#waiting = map;
  }

  /** Call once for each picture. */
  catchUp(): void {
    const map = this.#waiting;
    if (!map) return;
    const until = performance.now() + ROADS_MS;
    if (!prepareCourses(map, () => performance.now() < until)) return;
    this.#waiting = undefined;
    this.#show(map);
  }
}
