// Reads the build plan, the plan before it and the checklist, so that the checks and the page use the documents themselves.
import { readFileSync } from 'node:fs';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
export const PLAN = read('../../../BUILD_PLAN.md'), OLD_PLAN = read('../../../archive/BUILD_PLAN-2026-12-19.md'), CHECKLIST = read('../../../CHECKLIST.md');

export interface Task { id: string; name: string; version: string; body: string; needs: string[]; look: string; decide: string; done: string; built: boolean }
export interface Version { id: string; name: string; gets: string; tasks: string[] }
export interface Item { id: number; name: string; group: string; done: boolean; tasks: string[] }

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();
/** "A20–A24" and "A20, A22" as single codes. */
export const codes = (text: string): string[] => [...text.matchAll(/\b([ABCR])(\d\d)(?:–\1(\d\d))?/g)].flatMap(([, letter, from, to]) =>
  Array.from({ length: Number(to ?? from) - Number(from) + 1 }, (_, i) => `${letter}${String(Number(from) + i).padStart(2, '0')}`));

/** The rows of the build order table. */
export const versions = (plan: string): Version[] => [...plan.matchAll(/^\| \*\*([\d.]+)\*\* ([^|]+?) \| ([^|]+?) \| (\d+) \| ([^|]+?) \|$/gm)].map(([, id, name, gets, count, list]) => {
  const tasks = codes(list!);
  if (tasks.length !== Number(count)) throw new Error(`Version ${id} says ${count} tasks and names ${tasks.length}`);
  return { id: id!, name: name!, gets: gets!, tasks };
});

const field = (body: string, name: string): string => flat(new RegExp(`\\*\\*${name}:\\*\\*([\\s\\S]*?)(?=\\*\\*(?:Look|Decide with Lucas first|Needs|Done when):\\*\\*|$)`).exec(body)?.[1] ?? '');
/** Every task under a heading, with the version it stands under. */
export const tasks = (plan: string): Task[] => {
  const found: Task[] = [];
  for (const part of plan.split(/^(?=## )/m)) {
    const version = /^## Version ([\d.]+):/.exec(part)?.[1] ?? '';
    for (const text of part.split(/^(?=#### )/m).slice(1)) {
      const [, id, name, tick] = /^#### (\w+) · (.*?)( ✅)?\n/.exec(text)!, body = text.slice(text.indexOf('\n')).split(/\n(?:###? |---|\*\*Milestone)/)[0]!;
      found.push({ id: id!, name: name!, version, body, needs: codes(field(body, 'Needs')), look: field(body, 'Look'), decide: field(body, 'Decide with Lucas first'), done: field(body, 'Done when'), built: Boolean(tick) });
    }
  }
  return found;
};

export const items = (list: string): Item[] => {
  const found: Item[] = [];
  let group = '';
  for (const part of list.split(/\n(?=#{2,3} |- \[)/)) {
    const head = /^#{2,3} (.*)/.exec(part); if (head) { group = head[1]!; continue; }
    const row = /^- \[(.)\] \*\*(\d+)\. ([\s\S]*?)\*\*/.exec(part); if (!row) continue;
    const text = flat(part), last = /\(((?:[ABCR]\d\d(?:, )?)+)\)/.exec(text);
    found.push({ id: Number(row[2]), name: flat(row[3]!).replace(/[.,:]$/, ''), group, done: row[1] === 'x', tasks: last ? codes(last[1]!) : [] });
  }
  return found;
};

export const isMockup = (task: Task): boolean => /need(s)? a mockup/.test(task.look);
