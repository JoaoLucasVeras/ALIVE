// The game's own store for saves. The report can only pretend that the browser is full.
import type { SaveStore } from '../../../../game/apps/client/src/session/save-store.ts';
import { NO_ROOM, openSaveStore as open } from '../../../../game/apps/client/src/session/save-store.ts?real';

export * from '../../../../game/apps/client/src/session/save-store.ts?real';
export async function openSaveStore(): Promise<SaveStore> {
  const store = await open('alive-report-059');
  return { ...store, add: (...save) => ((globalThis as { FULL?: boolean }).FULL ? Promise.reject(new Error(NO_ROOM)) : store.add(...save)) };
}
