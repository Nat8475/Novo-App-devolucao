import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Separado do vite.config.ts para não subir o Worker nos testes de lógica e da API.
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
});
