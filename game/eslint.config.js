import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** Code that must give the same result on every computer. `sim` includes `sim/src/ai`. */
const DETERMINISTIC = ['packages/{sim,mapgen,hex}/**/*.ts'];

const OUTSIDE_INPUT =
  'The simulation must not read outside input. See "Determinism rules" in docs/ENGINE_DESIGN.md.';
const USE_SEEDED = 'Use the seeded random streams, so the same seed always gives the same world.';

export default tseslint.config(
  { ignores: ['**/node_modules/', '**/dist/', '**/coverage/'] },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    files: ['**/*.ts'],
    // TypeScript already reports unknown names, and knows each package's environment.
    rules: { 'no-undef': 'off' },
  },
  {
    files: DETERMINISTIC,
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: USE_SEEDED },
      ],
      'no-restricted-globals': [
        'error',
        ...[
          'Date',
          'performance',
          'crypto',
          'process',
          'setTimeout',
          'setInterval',
          // These would let the names above in through the back door.
          'globalThis',
          'global',
          'window',
          'self',
        ].map((name) => ({ name, message: OUTSIDE_INPUT })),
      ],
    },
  },
);
