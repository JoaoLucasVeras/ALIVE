// The days that the mockup shows, from two lives: one that goes well, and one where too few people gather food.
import type { Shot } from './states.ts';
import { join, settle } from './states.ts';

export const shots: Record<string, Shot> = {};
const { life, second } = settle(), start = life.shot(); shots.today = { ...start, place: { ...start.place, store: null }, store: {}, ate: [] };
const take = (name: string, when: boolean, i = 0): void => { if (when && !shots[name]) shots[name] = life.shot(i); };
for (let day = 1; day <= 520; day++) {
  life.next(); if (day === 200) life.found(second[0]!, 'Oakridge'); if (day === 320) join(life, second);
  const [home, other] = life.world.settlements; take('camp', home!.sites.some(({ work }) => work > 0));
  take('waiting', day > 330 && !!other?.sites.some(({ stopped }) => stopped), 1); take('almost', day > 400 && home!.people >= 51_000 && home!.foodGroups.length > 1); take('village', day > 495 && home!.sites.some(({ work }) => work > 0));
}
const poor = settle().life; for (let day = 1; day <= 48; day++) { poor.lazy = day > 12; poor.next(); } shots.hungry = poor.shot();
