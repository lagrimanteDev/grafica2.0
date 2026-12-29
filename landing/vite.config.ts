import { defineConfig } from 'vite';

// Landing estática e independente do ERP: sem proxy, sem chamadas a APIs.
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, sourcemap: false },
  server: { host: '127.0.0.1' },
});
