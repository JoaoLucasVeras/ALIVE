import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      '{packages,apps}/*/{src,test}/**/*.test.ts',
      'tools/**/*.test.ts',
      'test/**/*.test.ts',
    ],
  },
});
