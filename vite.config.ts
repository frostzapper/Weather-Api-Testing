import { defineConfig } from 'vitest/config';

// Set VITE_BASE_PATH or replace <REPO-NAME> with your GitHub repository name (e.g. '/atmosphere/').
// The GitHub Actions workflow sets VITE_BASE_PATH automatically from the repository name.
export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE_PATH ?? (command === 'build' ? '/<REPO-NAME>/' : '/'),
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
  },
}));
