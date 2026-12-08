import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/__tests__/setup.ts'],
    css: true,
    // El motor recorre el índice unificado completo en algunas pruebas.
    testTimeout: 15_000,
    exclude: ['e2e/**', 'node_modules/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/main.tsx',
        'src/__tests__/**',
        'src/mocks/**',
      ],
      // Suelo medido el 2026-11-19 sobre todo `src/` (31,98 % stmts / 33,33 % lines).
      // Los umbrales son un trinquete: suben cuando la suite crece, nunca bajan.
      thresholds: {
        statements: 31,
        branches: 20,
        functions: 25,
        lines: 32,
      },
    },
  },
});
