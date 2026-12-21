import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const page = (name: string): string => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  build: {
    // PixiJS alone is about 500 kB.
    chunkSizeWarningLimit: 800,
    rollupOptions: { input: { game: page('./index.html'), gallery: page('./gallery.html') } },
  },
});
