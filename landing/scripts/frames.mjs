// Gera frames determinísticos da jornada (Gate 2/3) a partir do preview local.
// Uso: node scripts/frames.mjs [url] [saida]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:4173/';
const out = process.argv[3] || 'evidence/landing/frames';
const pontos = (process.env.PONTOS || '0,0.1,0.18,0.26,0.3,0.36,0.42,0.48,0.56,0.61,0.66,0.71,0.77,0.85,0.92,0.97,1').split(',').map(Number);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const externos = [];
page.on('request', (r) => { const u = new URL(r.url()); if (u.hostname !== '127.0.0.1') externos.push(r.url()); });
await page.goto(url, { waitUntil: 'networkidle' });
await page.mouse.wheel(0, 1); // dispara o carregamento das camadas
await page.waitForLoadState('networkidle');
await page.evaluate(() => document.fonts.ready);
for (const p of pontos) {
  await page.evaluate((p) => window.__epa.irPara(p), p);
  await page.waitForTimeout(900); // deixa o scrub assentar
  const prog = await page.evaluate(() => window.__epa.progresso());
  await page.screenshot({ path: `${out}/p${String(p.toFixed(2)).replace('.', '_')}.png` });
  console.log(p, '→', prog.toFixed(3));
}
console.log('faltando:', await page.evaluate(() => window.__epa.camadasFaltando()));
console.log('externos:', externos);
await browser.close();
