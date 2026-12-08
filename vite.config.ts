import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Relative base so the build works on any static host path (e.g. GitHub Pages project sites).
  base: './',
  plugins: [preact()],
  // MapLibre (~1.1 MB, 300 kB gzipped) is its own chunk, loaded only when a map is shown.
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', '.agents/skills/**/*.test.mjs', 'evals/**/*.test.mjs'],
  },
});
