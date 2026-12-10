import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Relative base so the build works on any static host path (e.g. GitHub Pages project sites).
  base: './',
  plugins: [preact()],
  // MapLibre (~1.1 MB, 300 kB gzipped) is its own chunk, loaded only when a map is shown.
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    globals: true,
    // Components get a DOM; everything else runs in plain Node, which starts much faster.
    // A .ts test that needs a DOM says so with a `// @vitest-environment jsdom` first line.
    projects: [
      { extends: true, test: { name: 'dom', environment: 'jsdom', include: ['src/**/*.test.tsx'] } },
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', '.agents/skills/**/*.test.mjs', 'evals/**/*.test.mjs'],
        },
      },
    ],
  },
});
