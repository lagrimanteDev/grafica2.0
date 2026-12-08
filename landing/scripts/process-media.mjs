// Processa os masters (assets-src/ e evidence/erp/) em mídia web (public/media/), usando o
// próprio Chromium do Playwright como codificador (canvas → WebP/JPEG). Sem dependências extras.
// Uso: node scripts/process-media.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => resolve(ROOT, p);
const out = (p) => resolve(ROOT, 'public/media', p);

// [entrada, saída, largura, formato, qualidade, recorte opcional {x,y,w,h} em px da fonte]
const JOBS = [
  ['assets-src/H01-hero-clean-4k.jpg', 'hero/h01-2560.webp', 2560, 'webp', 0.8],
  ['assets-src/H01-hero-clean-4k.jpg', 'hero/h01-1920.webp', 1920, 'webp', 0.8],
  ['assets-src/H01-hero-clean-4k.jpg', 'hero/h01-1280.webp', 1280, 'webp', 0.8],
  ['assets-src/H01-hero-clean-4k.jpg', 'hero/h01-1920.jpg', 1920, 'jpeg', 0.82],
  ['assets-src/H01-hero-clean-4k.jpg', '../../assets-src/H01-hero-clean-3840.jpg', 3840, 'jpeg', 0.92],
  ['assets-src/H02-hero-mobile-2k.jpg', 'hero/h02-1080.webp', 1080, 'webp', 0.8],
  ['assets-src/H02-hero-mobile-2k.jpg', 'hero/h02-720.webp', 720, 'webp', 0.8],
  ['assets-src/M01-paper-macro-2k.jpg', 'scenes/m01-1920.webp', 1920, 'webp', 0.8],
  ['assets-src/M01-paper-macro-2k.jpg', 'scenes/m01-1280.webp', 1280, 'webp', 0.8],
  ['assets-src/M02-worktable-2k.jpg', 'scenes/m02-1920.webp', 1920, 'webp', 0.8],
  ['assets-src/M02-worktable-2k.jpg', 'scenes/m02-1280.webp', 1280, 'webp', 0.8],
  ['evidence/erp/U01-f-atendimento-preenchido-full.png', 'ui/u01-atendimento-preenchido.webp', 2880, 'webp', 0.9],
  ['evidence/erp/U01-c-atendimento-os-gerada.png', 'ui/u01-os-gerada.webp', 2880, 'webp', 0.9],
  ['evidence/erp/U01-f-atendimento-preenchido-full.png', 'ui/u01-atendimento-preenchido-1440.webp', 1440, 'webp', 0.88],
  // Camadas recortadas (máscaras) quando existirem
  ['assets-src/L-paper.png', 'layers/paper-2560.webp', 2560, 'webp', 0.85],
  ['assets-src/L-rollers.png', 'layers/rollers-2560.webp', 2560, 'webp', 0.85],
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
const report = [];
for (const [i, o, w, fmt, q, crop] of JOBS) {
  const inPath = src(i);
  if (!existsSync(inPath)) { report.push({ saida: o, status: 'fonte ausente' }); continue; }
  const mime = extname(i) === '.png' ? 'image/png' : 'image/jpeg';
  const b64in = readFileSync(inPath).toString('base64');
  const b64 = await page.evaluate(async ({ b64in, mime, w, fmt, q, crop }) => {
    const blob = await (await fetch(`data:${mime};base64,${b64in}`)).blob();
    const bmp = await createImageBitmap(blob);
    const c = crop || { x: 0, y: 0, w: bmp.width, h: bmp.height };
    const h = Math.round((w * c.h) / c.w);
    const cv = new OffscreenCanvas(w, h);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, c.x, c.y, c.w, c.h, 0, 0, w, h);
    const ob = await cv.convertToBlob({ type: `image/${fmt}`, quality: q });
    const buf = new Uint8Array(await ob.arrayBuffer());
    let s = ''; for (let k = 0; k < buf.length; k += 0x8000) s += String.fromCharCode(...buf.subarray(k, k + 0x8000));
    return { data: btoa(s), w, h };
  }, { b64in, mime, w, fmt, q, crop });
  const op = out(o);
  mkdirSync(dirname(op), { recursive: true });
  writeFileSync(op, Buffer.from(b64.data, 'base64'));
  report.push({ saida: o, dimensoes: `${b64.w}x${b64.h}`, kb: +(statSync(op).size / 1024).toFixed(1) });
}
await browser.close();
console.table(report);
writeFileSync(resolve(ROOT, 'docs/media-report.json'), JSON.stringify(report, null, 2));
