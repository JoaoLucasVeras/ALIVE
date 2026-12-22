// The old and the new order side by side, in plain words: no task codes, only names and checklist numbers.
import { CHECKLIST, OLD_PLAN, PLAN, items, isMockup, tasks, versions } from './plan.ts';

export interface Row { id: string; name: string; oldName: string; item: number; version: string; was: string; fresh: boolean; moved: boolean; changed: boolean; built: boolean; mockup: boolean; decide: string; look: string; steps: string[]; needs: string[]; done: string }

export const compare = (): { old: { id: string; name: string; gets: string; tasks: string[] }[]; now: { id: string; name: string; gets: string; tasks: string[] }[]; tasks: Row[] } => {
  const old = versions(OLD_PLAN), now = versions(PLAN), all = tasks(PLAN), before = new Map(tasks(OLD_PLAN).map((t) => [t.id, t])), list = items(CHECKLIST);
  const names = new Map(all.map((t) => [t.id, t.name])), was = new Map(old.flatMap((v) => v.tasks.map((id) => [id, v.id] as const)));
  const plain = (text: string): string => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim()
    .replace(/\b([ABCR]\d\d)\b/g, (id) => (names.has(id) ? `“${names.get(id)}”` : id));
  const words = (text: string): string => text.replace(/\s+/g, ' ');
  return {
    old, now,
    tasks: all.map((t) => ({
      id: t.id, name: t.name, oldName: before.get(t.id)?.name ?? t.name, item: list.find((i) => i.tasks.includes(t.id))?.id ?? 0, version: t.version, was: was.get(t.id) ?? '',
      fresh: !was.has(t.id), moved: was.has(t.id) && was.get(t.id) !== t.version, built: t.built,
      changed: !t.built && before.has(t.id) && words(before.get(t.id)!.body) !== words(t.body),
      mockup: isMockup(t), look: plain(t.look), decide: plain(t.decide),
      steps: t.body.split(/\n\n/)[0]!.split(/\n(?=\d+\. \[)/).map((s) => plain(s.replace(/^\s*\d+\. \[.\] /, ''))).filter(Boolean),
      needs: t.needs.map((id) => names.get(id)!), done: plain(t.done),
    })),
  };
};
