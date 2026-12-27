import type { GameData } from './types.ts';

/** The same design data with another way to balance food, to compare them by playing. */
export function withFoodSetting(data: GameData, id: string): GameData {
  const setting = data.defaults.foodSettings.find((row) => row.id === id);
  if (!setting) throw new RangeError(`There is no food setting "${id}"`);
  const { foodPerDay, foodWorkMultiplier } = setting;
  const people = { ...data.defaults.people, foodPerDay, foodWorkMultiplier };
  return { ...data, defaults: { ...data.defaults, people } };
}
