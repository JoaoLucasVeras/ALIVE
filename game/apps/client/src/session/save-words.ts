import type { SaveInfo } from './save-list.ts';

/** From about then on a date needs its year, in milliseconds. */
const UNCLEAR_AFTER = 300 * 24 * 60 * 60_000;

/** When a game was saved, on the player's own clock: "Today 14:05", "30 December 20:15". */
export function savedWhen(at: number, now: number): string {
  if (now - at < 60_000 && now >= at) return 'Just now';
  const then = new Date(at);
  const today = new Date(now);
  const time = then.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (then.toDateString() === today.toDateString()) return `Today ${time}`;
  if (then.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`;
  const day = `${then.getDate()} ${then.toLocaleDateString('en-GB', { month: 'long' })}`;
  const year = now - at < UNCLEAR_AFTER ? '' : ` ${then.getFullYear()}`;
  return `${day}${year} ${time}`;
}

/** "Last saved 3 minutes ago." */
export function lastSaved(at: number | undefined, now: number): string {
  if (at === undefined) return 'Not saved yet.';
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return 'Last saved just now.';
  if (minutes >= 60) return `Last saved: ${savedWhen(at, now)}.`;
  return `Last saved ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago.`;
}

/** The day in the game, and how many people there are. */
export const savedDay = ({ date, count }: Pick<SaveInfo, 'date' | 'count'>): string =>
  `Year ${date.year} · ${date.season} ${date.day} · ${count.toLocaleString('en')} people`;

export const fileSize = (bytes: number): string =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('en')} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** A name that every computer takes for a file. Names of peoples can hold any letter. */
export function fileName(people: string, year: number, kind: 'save' | 'recording'): string {
  const safe = people
    .replace(/[\p{Cc}<>:"/\\|?*]/gu, '')
    .replace(/^\.+/, '')
    .trim();
  return `${safe || 'ALIVE'}, year ${year}.alive-${kind}`;
}
