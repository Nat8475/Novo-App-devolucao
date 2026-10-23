import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Fotos das telas para a documentação (`npm run docs:imagens`, salva em docs/imagens/).
// Fica fora do `npm run test:e2e` para o CI não regravar as imagens.
export default defineConfig({ ...base, testDir: 'test/docs', retries: 0 });
