import { defineConfig } from 'vitest/config';

// The GitHub Actions workflow sets VITE_BASE_PATH automatically from the repository name.
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  build: {
    target: 'es2022',
  },
  test: {
    include: ['src/__tests__/**/*.test.ts'],
  },
});
