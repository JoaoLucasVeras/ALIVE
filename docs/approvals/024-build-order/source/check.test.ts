// Checks the build plan against itself, the checklist and the design notes: node --test docs/approvals/024-build-order/source/check.test.ts
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compare } from './compare.ts';
import { CHECKLIST, OLD_PLAN, PLAN, codes, items, tasks, versions, type Task } from './plan.ts';

const docs = new URL('../../../', import.meta.url), read = (name: string): string => readFileSync(new URL(name, docs), 'utf8').replaceAll('\r\n', '\n');
const order = versions(PLAN), all = tasks(PLAN), byId = new Map(all.map((t) => [t.id, t])), line = order.flatMap((v) => v.tasks), list = items(CHECKLIST);

/** What a task needs that does not come before it. Empty for a good order. */
const tooEarly = (sequence: string[], find: (id: string) => Task | undefined): string[] =>
  sequence.flatMap((id, at) => (find(id)?.needs ?? []).filter((need) => !sequence.slice(0, at).includes(need)).map((need) => `${id} needs ${need}`));

test('every task is in the order once, under its own version, in the same place', () => {
  assert.equal(new Set(line).size, line.length);
  assert.deepEqual(all.map((t) => t.id), line);
  for (const v of order) for (const id of v.tasks) assert.equal(byId.get(id)!.version, v.id, id);
});
test('every task can start when its turn comes', () => assert.deepEqual(tooEarly(line, (id) => byId.get(id)), []));
test('the check finds a task that comes too early', () => {
  for (const [first, later] of [['A27', 'A46'], ['A44', 'A32'], ['A39', 'A45']] as const) {
    const swapped = line.map((id) => (id === first ? later : id === later ? first : id));
    assert.ok(tooEarly(swapped, (id) => byId.get(id)).includes(`${later} needs ${first}`));
  }
});
test('no Done when waits for a later task', () => {
  for (const t of all) for (const id of codes(t.done)) assert.ok(line.indexOf(id) <= line.indexOf(t.id), `${t.id}: ${id}`);
});
test('every task has steps, what it needs and a Done when', () => {
  for (const t of all) { assert.match(t.body, /^1\. \[/m, t.id); assert.match(t.body, /\*\*Needs:\*\*/, t.id); assert.ok(t.done.length > 8, t.id); for (const id of t.needs) assert.ok(byId.has(id), `${t.id} needs ${id}`); }
});
test('steps are numbered 1, 2, 3', () => {
  for (const t of all) assert.deepEqual([...t.body.matchAll(/^(\d+)\. \[/gm)].map((m) => Number(m[1])), [...t.body.matchAll(/^(\d+)\. \[/gm)].map((_, i) => i + 1), t.id);
});
test('finished work is untouched', () => {
  const words = (t: Task): string => t.body.replace(/\*\*Needs:\*\* (S01|nothing)\. /, '').replace(/\s+/g, ' '), old = new Map(tasks(OLD_PLAN).map((t) => [t.id, t]));
  for (const t of all.filter((x) => x.version === '0.2')) { assert.ok(t.built, t.id); assert.equal(words(t), words(old.get(t.id)!), t.id); }
  assert.equal(all.filter((t) => t.built && t.version === '0.2').length, 15);
});
test('nothing of the old plan is lost', () => {
  const old = versions(OLD_PLAN).flatMap((v) => v.tasks);
  assert.equal(old.length, 94);
  assert.deepEqual(old.filter((id) => !byId.has(id)), []);
});
test('the checklist has every task once, in the version the plan gives it', () => {
  const open = list.filter((i) => !i.done);
  for (const t of all.filter((x) => !x.built)) {
    const at = open.filter((i) => i.tasks.includes(t.id));
    assert.equal(at.length, 1, `${t.id} is in items ${at.map((i) => i.id).join(', ')}`);
    assert.ok(at[0]!.group === 'Now' || codeGroup(at[0]!.group).includes(t.version), `${t.id} (${t.version}) is under "${at[0]!.group}"`);
  }
  for (const i of open) for (const id of i.tasks) assert.ok(byId.has(id), `item ${i.id}: ${id}`);
});
const codeGroup = (group: string): string[] => group.match(/\d+\.\d+/g) ?? [];
test('checklist items keep their order within a version', () => {
  for (const v of order.slice(1)) {
    const first = list.filter((i) => !i.done && i.tasks.length > 0 && codeGroup(i.group)[0] === v.id).map((i) => Math.min(...i.tasks.map((id) => line.indexOf(id))));
    assert.deepEqual(first, [...first].sort((a, b) => a - b), v.id);
  }
});
test('checklist numbers are 1 to the last, each once, and its count is right', () => {
  assert.deepEqual(list.map((i) => i.id).sort((a, b) => a - b), list.map((_, i) => i + 1));
  const done = list.filter((i) => i.done).length, now = list.filter((i) => !i.done && i.group === 'Now').length;
  const [, d, n, l, sum] = /(\d+) done, (\d+) now, (\d+) left to do \((\d+) items\)/.exec(CHECKLIST)!.map(Number);
  assert.deepEqual([d, n, l, sum], [done, now, list.length - done - now, list.length]);
});
test('every part of every design note with rules is built somewhere', () => {
  const table = PLAN.slice(PLAN.indexOf('## Where each design note is built'), PLAN.indexOf('## Version 0.2'));
  const notRules = /^(In short|The (two|three|four|five|six|seven)? ?decisions|Worked examples|Three examples|The pace|How soon|Found while|Rules for the build|What it changes|What it adds up|How to add|Where it goes)/;
  let count = 0;
  for (const name of ['SETTLEMENT', 'STAGES', 'WAR', 'WINNING', 'ERAS', 'PATHS', 'PROJECTS', 'AI']) {
    const rows = table.slice(table.indexOf(`(${name}_DESIGN.md)`)), mine = rows.slice(0, 20 + (rows.slice(20).search(/\(\w+_DESIGN\.md\)|^---/m) + 1 || rows.length));
    for (const [, n, title] of read(`${name}_DESIGN.md`).matchAll(/^## (\d+)\. (.*?)(?: \*\*\(new\)\*\*)?$/gm)) {
      if (notRules.test(title!)) continue;
      count++; assert.ok(mine.includes(`${n}. ${title}`), `${name}: ${n}. ${title}`);
    }
  }
  assert.ok(count > 30, String(count));
  for (const id of codes(table)) assert.ok(byId.has(id), id);
});
test('every technology, era and great project has its version', () => {
  const data = JSON.parse(readFileSync(new URL('../game/packages/data/game_data.json', docs), 'utf8')) as { eras: { id: string; name: string }[]; technologies: { era: string }[] };
  const at: Record<string, string> = { stone: 'A21', bronze: 'A41', iron: 'A32', medieval: 'A50', renaissance: 'A53', industrial: 'A54', modern: 'A55' };
  for (const era of data.eras) { const n = data.technologies.filter((t) => t.era === era.id).length; assert.match(byId.get(at[era.id]!)!.body.replace(/\s+/g, ' '), new RegExp(`the ${n} ${era.name}`), era.id); }
});
test('every link in the plan and the checklist leads somewhere', () => {
  const anchors = (text: string): Set<string> => new Set([...text.matchAll(/^#+ (.*)$/gm)].map((m) => m[1]!.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-')));
  for (const [name, text] of [['BUILD_PLAN.md', PLAN], ['CHECKLIST.md', CHECKLIST], ['archive/BUILD_PLAN-2026-12-19.md', OLD_PLAN]] as const) for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (link!.startsWith('http')) continue;
    const [path, anchor] = link!.split('#'), target = path ? new URL(path, new URL(name, docs)) : new URL(name, docs);
    assert.ok(existsSync(target), `${name}: ${link}`);
    if (anchor && target.pathname.endsWith('.md')) assert.ok(anchors(readFileSync(target, 'utf8')).has(anchor), `${name}: ${link}`);
  }
  assert.ok(readdirSync(new URL('approvals/', docs)).includes('024-build-order'));
});
test('the page says the same as the plan, in plain words', () => {
  const { tasks: rows, old, now } = compare();
  assert.equal(rows.length, all.length); assert.equal(old.length, 8); assert.equal(now.length, 13);
  for (const r of rows) { assert.ok(r.built || r.item > 0, r.id); assert.ok(r.steps.length > 0, r.id); assert.doesNotMatch([r.name, r.look, r.decide, r.done, ...r.steps, ...r.needs].join(' '), /\b[ABCR]\d\d\b/, r.id); }
  assert.equal(rows.filter((r) => r.fresh).length + 94, rows.length);
});
