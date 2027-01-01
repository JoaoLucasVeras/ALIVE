import { REST } from './crowd-counts.ts';
import type { Load, Tool } from './sprites/carried.ts';

/** How a job looks. */
export interface JobLook {
  tool?: Tool;
  /** What they bring home. */
  load?: Load;
  /** How they move at work. */
  act: 'swing' | 'bend' | 'stalk' | 'still';
  /** How long they stay there, in seconds. */
  stay: number;
}

/** The jobs of the Stone era, approved by Lucas on 2026-12-31, and how those at home spend the day. */
const LOOKS: Readonly<Record<string, JobLook>> = {
  berries: { load: 'berries', act: 'bend', stay: 8 },
  wild_grain: { tool: 'sickle', load: 'grain', act: 'bend', stay: 8 },
  grain: { tool: 'sickle', load: 'grain', act: 'bend', stay: 9 },
  wood: { tool: 'axe', load: 'logs', act: 'swing', stay: 8 },
  game: { tool: 'spear', load: 'game', act: 'stalk', stay: 11 },
  fish: { tool: 'net', load: 'fish', act: 'swing', stay: 10 },
  stone: { tool: 'hammer', load: 'stoneLump', act: 'swing', stay: 9 },
  clay: { tool: 'stick', load: 'clay', act: 'bend', stay: 7 },
  reeds: { tool: 'sickle', load: 'reedBundle', act: 'bend', stay: 7 },
  flint_tools: { tool: 'hammer', load: 'bundle', act: 'swing', stay: 14 },
  baskets: { load: 'wovenBasket', act: 'bend', stay: 14 },
  smoked_food: { load: 'fish', act: 'bend', stay: 14 },
  hide_clothing: { tool: 'stick', load: 'hide', act: 'bend', stay: 14 },
  charcoal: { tool: 'stick', load: 'bundle', act: 'bend', stay: 14 },
  haul: { load: 'bundle', act: 'bend', stay: 3 },
  learn: { act: 'still', stay: 20 },
  [REST]: { act: 'still', stay: 7 },
};
/** Work of later eras, until it has a look of its own. */
const OTHER: JobLook = { load: 'bundle', act: 'bend', stay: 10 };

export const jobLook = (key: string): JobLook => LOOKS[key] ?? OTHER;
export const hasLook = (key: string): boolean => key in LOOKS;
