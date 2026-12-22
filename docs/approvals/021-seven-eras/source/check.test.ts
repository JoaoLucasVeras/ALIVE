import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DATA, look, STUCK, total } from './eras.ts';

const missing = (overseas: boolean, olderPrice: boolean) => look({ overseas, olderPrice }).flatMap((e) => e.technologies).filter((t) => t.why).map((t) => t.id).sort();

test('seven eras: 45 technologies and 34 buildings up to Medieval, 31 and 20 after it', () => {
  const eras = look({ overseas: true, olderPrice: false }), count = (list: typeof eras) => [list.flatMap((e) => e.technologies).length, list.flatMap((e) => e.buildings).length];
  assert.equal(eras.length, 7); assert.deepEqual(count(eras.slice(0, 4)), [45, 34]); assert.deepEqual(count(eras.slice(4)), [31, 20]);
});
test('as the data is today, a people alone is stuck in the Industrial era', (t) => {
  const eras = look({ overseas: true, olderPrice: false });
  for (const e of eras) if (!STUCK.includes(e.id)) assert.ok([...e.technologies, ...e.buildings].every((x) => !x.why), e.id);
  for (const id of STUCK) assert.ok(eras.find((e) => e.id === id)!.buildings.every((b) => b.why === 'price'), id);
  t.diagnostic(JSON.stringify(total(eras)));
  for (const e of eras) t.diagnostic(`${e.id}: ${e.technologies.filter((x) => !x.why).length} of ${e.technologies.length} technologies, ${e.buildings.filter((x) => !x.why).length} of ${e.buildings.length} buildings`);
});
test('with the price of the era before, everything can be reached', () => {
  assert.deepEqual(total(look({ overseas: true, olderPrice: true })), { learned: 76, technologies: 76, built: 54, buildings: 54 });
});
test('one continent costs exactly three technologies, and no era', () => {
  assert.deepEqual(missing(false, true), ['new_crops', 'plantations', 'textile_mills']);
  const eras = look({ overseas: false, olderPrice: true });
  assert.ok(eras.flatMap((e) => e.technologies).filter((t) => t.signature).every((t) => !t.why));
  assert.deepEqual(eras.flatMap((e) => e.buildings).filter((b) => b.why).map((b) => [b.id, b.why]), [['textile_mill', 'ocean']]);
});
test('every era after Stone still has the six technologies the next one asks for, on one continent', () => {
  for (const e of look({ overseas: false, olderPrice: true })) assert.ok(e.technologies.filter((t) => !t.why).length >= DATA.defaults.research.signatureAfterTechnologies, e.id);
});
test('the share of all research that the later eras hold', (t) => {
  const sum = (ids: string[]) => DATA.technologies.filter((x) => ids.includes(x.era)).reduce((n, x) => n + x.research, 0) / 1000, all = sum(DATA.eras.map((e) => e.id));
  for (const e of DATA.eras) t.diagnostic(`${e.id} ${sum([e.id])}, ${Math.round((sum([e.id]) / all) * 100)}%`);
  assert.equal(all, 37930);
});
test('the World knowledge project costs half of what the winning note says', () => {
  assert.equal(DATA.technologies.find((t) => t.id === 'world_knowledge_project')!.research, 1800 * 1000);
  assert.equal(DATA.eras.at(-1)!.researchCost * 3, 3600 * 1000);
});
