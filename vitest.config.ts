import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'shared'),
      '@server': path.resolve(__dirname, 'server/src'),
      '@client': path.resolve(__dirname, 'client/src'),
    },
  },
  test: {
    globals: true,
    setupFiles: ['./client/__tests__/setup.ts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'node-suite',
          environment: 'node',
          include: [
            'shared/__tests__/**/*.test.ts',
            'server/__tests__/**/*.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'client-a11y',
          environment: 'jsdom',
          include: ['client/__tests__/**/*.test.tsx'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['shared/**/*.ts', 'server/src/**/*.ts', 'client/src/**/*.{ts,tsx}'],
      exclude: ['**/__tests__/**', '**/*.d.ts'],
    },
  },
});
