import { loadGameData } from '@alive/data';
import gameData from '@alive/data/game_data.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { storeBox, WARN_DAYS } from './store-box.tsx';

const tools = { id: 'tools', name: 'Tools', amount: 22 };

describe('a store in the top bar', () => {
  it('warns from one season before it runs out', () => {
    expect(WARN_DAYS).toBe(loadGameData(gameData).defaults.time.daysPerSeason);
    expect(storeBox({ ...tools, daysLeft: WARN_DAYS + 1 }).warning).toBe(false);
    expect(storeBox({ ...tools, daysLeft: WARN_DAYS }).warning).toBe(true);
    expect(storeBox({ ...tools, daysLeft: 0 }).warning).toBe(true);
  });

  it('does not warn about what does not go down, even when there is none', () => {
    expect(storeBox({ id: 'tin_ore', name: 'Tin', amount: 0 }).warning).toBe(false);
  });

  it('says in words when it runs out', () => {
    expect(storeBox({ ...tools, daysLeft: 12 }).title).toBe('Tools: runs out in 12 days');
    expect(storeBox({ ...tools, daysLeft: 1 }).title).toBe('Tools: runs out in 1 day');
    expect(storeBox({ ...tools, amount: 0, daysLeft: 0 }).title).toBe('Tools: none left');
    expect(storeBox(tools).title).toBeUndefined();
  });
});
