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
    // Subir o D1 com todas as migrações (`criarAmbienteTeste`) passa de 10 s com muitos arquivos em paralelo.
    hookTimeout: 30_000,
  },
});
