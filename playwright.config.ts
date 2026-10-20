import { defineConfig, devices } from '@playwright/test';

// PORTA_E2E permite rodar duas cópias do repositório ao mesmo tempo (ex.: worktrees).
const porta = Number(process.env.PORTA_E2E) || 4173;

export default defineConfig({
  testDir: 'test/e2e',
  forbidOnly: !!process.env.CI,
  // Um teste por vez: todos usam o mesmo administrador e o mesmo banco local.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${porta}`,
    locale: 'pt-BR',
    // Os usuários estão no Brasil; sem isso o CI (UTC) erra o "hoje" entre 21h e 0h.
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    launchOptions: {
      // Permite usar um Chromium já instalado (ex.: PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium)
      executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run preparar && npm run build && npx vite preview --port ${porta} --strictPort`,
    url: `http://localhost:${porta}/api/saude`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
