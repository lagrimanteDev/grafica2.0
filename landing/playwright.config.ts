import { defineConfig } from '@playwright/test';

// Testes dos Gates 2 e 3 contra o build de produção servido localmente (sem rede externa).
export default defineConfig({
  testDir: './tests',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'evidence/landing/test-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173/',
    locale: 'pt-BR',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://127.0.0.1:4173/',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
