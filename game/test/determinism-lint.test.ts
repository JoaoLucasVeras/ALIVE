import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const eslint = new ESLint({ cwd: root });

async function brokenRules(file: string, code: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath: `${root}/${file}` });
  return (result?.messages ?? []).map((message) => message.ruleId);
}

const deterministic = [
  'packages/data/src/example.ts',
  'packages/sim/src/example.ts',
  'packages/sim/src/ai/example.ts',
  'packages/mapgen/src/example.ts',
  'packages/hex/src/example.ts',
];

describe('outside input is banned where results must repeat', () => {
  it.each(deterministic)('%s', async (file) => {
    const random = 'no-restricted-properties';
    const global = 'no-restricted-globals';
    expect(await brokenRules(file, 'export const a = Math.random();\n')).toEqual([random]);
    expect(await brokenRules(file, 'export const { random } = Math;\n')).toEqual([random]);
    expect(await brokenRules(file, 'export const a = Date.now();\n')).toEqual([global]);
    expect(await brokenRules(file, 'export const a = new Date();\n')).toEqual([global]);
    expect(await brokenRules(file, 'export const a = performance.now();\n')).toEqual([global]);
    expect(await brokenRules(file, 'export const a = globalThis.Date;\n')).toEqual([global]);
    expect(await brokenRules(file, 'export const a = Math.sin(1);\n')).toEqual([random]);
    expect(await brokenRules(file, 'export const a = Math.max(1, 2);\n')).toEqual([]);
  });

  it('does not apply to the client, which draws in real time', async () => {
    const code = 'export const a = Math.random() + Date.now();\n';
    expect(await brokenRules('apps/client/src/example.ts', code)).toEqual([]);
  });
});
