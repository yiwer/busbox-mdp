import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@hbads-busbox/api-client': resolve(import.meta.dirname, '../../packages/api-client/src/index.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    pool: 'threads',
    maxWorkers: 2,
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}', 'src/__tests__/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
    css: false,
    testTimeout: 15_000,
  },
});
