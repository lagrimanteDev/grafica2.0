// Grava a jornada Hero → Papel → Atendimento rolando com a roda do mouse (rolagem nativa, ida e volta).
// Uso: npm run preview (em outro terminal) e depois: node scripts/record.mjs
import { chromium } from '@playwright/test';
import { mkdirSync, renameSync, readdirSync } from 'node:fs';

const dir = 'evidence/landing/video';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir, size: { width: 1440, height: 900 } } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.mouse.move(720, 450);
await page.waitForTimeout(1500);
const total = await page.evaluate(() => document.querySelector('#jornada').offsetHeight - innerHeight);
// ~22 s de ida, com pausas nos passos; depois volta até o hero
for (let y = 0; y < total; y += 60) { await page.mouse.wheel(0, 60); await page.waitForTimeout(42); }
await page.waitForTimeout(1200);
for (let y = total; y > 0; y -= 180) { await page.mouse.wheel(0, -180); await page.waitForTimeout(30); }
await page.waitForTimeout(1500);
const nome = await page.video().path();
await ctx.close();
await browser.close();
renameSync(nome, `${dir}/jornada-gate3-1440.webm`);
console.log('vídeo:', `${dir}/jornada-gate3-1440.webm`, readdirSync(dir));
