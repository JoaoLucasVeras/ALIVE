// The game's own store for saves, beside that of other reports.
import { openSaveStore as open } from '../../../../game/apps/client/src/session/save-store.ts?real';

export * from '../../../../game/apps/client/src/session/save-store.ts?real';
export const openSaveStore = () => open('alive-report-064');
