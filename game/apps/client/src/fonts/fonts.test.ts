import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('./fonts.css');
const find = (text: string, pattern: RegExp): string => pattern.exec(text)?.[1] ?? '';
const faces = css
  .split('@font-face')
  .slice(1)
  .map((face) => ({
    family: find(face, /font-family: '(.+?)'/),
    weights: find(face, /font-weight: (.+?);/),
    file: find(face, /url\('\.\/(.+?)'\)/),
    letters: find(face, /unicode-range:\s*([^;]+);/)
      .split(/,\s*/)
      .map((range) =>
        range
          .slice(2)
          .split('-')
          .map((code) => parseInt(code, 16)),
      ),
  }));
const has = (family: string, letter: string): boolean => {
  const code = letter.codePointAt(0) ?? 0;
  return faces.some(
    (face) =>
      face.family === family &&
      face.letters.some(([from = 0, to = from]) => code >= from && code <= to),
  );
};

it('names every font file once, and each is a real one', () => {
  const files = readdirSync(new URL('.', import.meta.url)).filter((name) => /\.woff2$/.test(name));
  expect(faces.map(({ file }) => file).sort()).toEqual(files.sort());
  for (const file of files) {
    const start = readFileSync(new URL(`./${file}`, import.meta.url)).subarray(0, 4);
    expect(start.toString('latin1'), file).toBe('wOF2');
  }
});

it('has the weights of the approved look', () => {
  for (const { family, weights } of faces) {
    expect(weights).toBe(family === 'Inter' ? '400 600' : '500 600');
  }
});

it('has the letters of names in many languages', () => {
  for (const letter of 'Az09é·−“’Łőğ') {
    expect(has('Inter', letter), letter).toBe(true);
    expect(has('Space Grotesk', letter), letter).toBe(true);
  }
  for (const letter of 'ЖяΩλ') expect(has('Inter', letter), letter).toBe(true);
});

it('keeps the licence of both fonts beside them', () => {
  for (const name of ['inter', 'space-grotesk']) {
    expect(read(`./OFL-${name}.txt`)).toContain('SIL OPEN FONT LICENSE Version 1.1');
  }
});

it('is on both pages, and nothing in the game comes from the internet', () => {
  for (const page of ['index', 'gallery']) {
    expect(read(`../../${page}.html`)).toContain('/src/fonts/fonts.css');
  }
  const source = new URL('..', import.meta.url);
  const files = readdirSync(source, { recursive: true, encoding: 'utf8' }).filter(
    (name) => /\.(tsx?|css)$/.test(name) && !name.endsWith('.test.ts'),
  );
  expect(files.length).toBeGreaterThan(50);
  const pages = ['index.html', 'gallery.html'].map((name) => `../${name}`);
  for (const name of [...files, ...pages]) {
    const text = readFileSync(new URL(name.replaceAll('\\', '/'), source), 'utf8');
    expect(text, name).not.toMatch(/https?:\/\//);
  }
});
