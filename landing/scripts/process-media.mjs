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
  ['evidence/erp/U02-a-kanban.png', 'ui/u02-etapa-1.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U02-c2-kanban-etapa-2.png', 'ui/u02-etapa-2.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U02-c3-kanban-etapa-3.png', 'ui/u02-etapa-3.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U02-c4-kanban-etapa-4.png', 'ui/u02-etapa-4.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U02-c5-kanban-etapa-5.png', 'ui/u02-etapa-5.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U02-b-kanban-busca.png', 'ui/u02-busca.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U02-a-kanban.png', 'ui/u02-cartao.webp', 398, 'webp', 0.92, { x: 251, y: 643, w: 398, h: 308 }],
  ['evidence/erp/U02-e-os-impressao.png', 'ui/u02-os-impressa.webp', 1100, 'webp', 0.9],
  ['evidence/erp/U03-a-lancamento.png', 'ui/u03-a.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U03-b-lancamento-quantidade.png', 'ui/u03-b.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U03-c-lancamento-confirmado.png', 'ui/u03-c.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U04-a-historico.png', 'ui/u04-a.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U04-b-historico-7dias.png', 'ui/u04-b.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U04-c-historico-correcao.png', 'ui/u04-c.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U05-a-gestao.png', 'ui/u05-a.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U05-b-gestao-completo.png', 'ui/u05-b.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U06-a-equipe.png', 'ui/u06-a.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U07-a-config-catalogo.png', 'ui/u07-a.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U07-b-config-usuarios.png', 'ui/u07-b.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U07-c-config-auditoria.png', 'ui/u07-c.webp', 1920, 'webp', 0.9],
  ['evidence/erp/U07-d-config-backups.png', 'ui/u07-d.webp', 1920, 'webp', 0.9],
  // Camadas recortadas (máscaras) quando existirem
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
