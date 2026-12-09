// Gera V01 — arte geométrica azul fictícia (folheto A5) com marcas de corte e barras CMYK.
// Autoria própria, determinística (sem aleatoriedade): rodar de novo produz o mesmo arquivo.
// Uso: node scripts/gen-art.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../public/media/art/v01-folheto-a5.svg');

// A5 retrato = 148 × 210 mm. Escala 10 px/mm, com 12 mm de área técnica em volta.
const M = 120; // margem técnica (marcas)
const W = 1480, H = 2100;
const VW = W + M * 2, VH = H + M * 2;

function wave(i, n) {
  // Feixe de curvas suaves que cruzam a página em diagonal, como fibras de luz.
  const t = i / (n - 1);
  const y0 = H * (0.30 + 0.55 * t);
  const amp = 260 + 120 * Math.sin(t * Math.PI);
  const ph = t * 1.9;
  const pts = [];
  for (let k = 0; k <= 24; k++) {
    const x = (W * k) / 24;
    const u = k / 24;
    const y = y0 - u * H * 0.42 + amp * Math.sin(u * Math.PI * 1.15 + ph) * (0.55 + 0.45 * u);
    pts.push([x, y]);
  }
  // Catmull-Rom → Bézier para curva lisa
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let k = 0; k < pts.length - 1; k++) {
    const p0 = pts[k - 1] || pts[k], p1 = pts[k], p2 = pts[k + 1], p3 = pts[k + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

const N = 46;
let lines = '';
for (let i = 0; i < N; i++) {
  const t = i / (N - 1);
  const core = Math.exp(-Math.pow((t - 0.5) / 0.22, 2)); // feixe mais brilhante no centro
  const op = (0.18 + 0.72 * core).toFixed(3);
  const sw = (1.4 + 3.2 * core).toFixed(2);
  lines += `<path d="${wave(i, N)}" stroke="url(#fio)" stroke-width="${sw}" stroke-opacity="${op}" fill="none"/>`;
}

// Marcas de corte nos quatro cantos
const crop = (x, y, sx, sy) =>
  `<path d="M${x + sx * 18},${y} h${sx * 80} M${x},${y + sy * 18} v${sy * 80}" stroke="#1b1b1b" stroke-width="2"/>`;
// Marca de registro (alvo)
const reg = (cx, cy) =>
  `<g stroke="#1b1b1b" stroke-width="2" fill="none"><circle cx="${cx}" cy="${cy}" r="22"/><circle cx="${cx}" cy="${cy}" r="9"/><path d="M${cx - 38},${cy} h76 M${cx},${cy - 38} v76"/></g>`;
// Barra CMYK com tons
const cmyk = (x, y, vertical) => {
  const cols = ['#00A3E0', '#E5007E', '#FFE500', '#1b1b1b', '#7FD1F0', '#F27FBE', '#FFF27F', '#8c8c8c'];
  return cols
    .map((c, i) => vertical
      ? `<rect x="${x}" y="${y + i * 34}" width="34" height="34" fill="${c}"/>`
      : `<rect x="${x + i * 34}" y="${y}" width="34" height="34" fill="${c}"/>`)
    .join('');
};

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- V01 · Arte fictícia EPA (folheto A5 de demonstração). Autoria própria, gerada por scripts/gen-art.mjs. Sem marcas de clientes. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${VW}" height="${VH}">
  <defs>
    <linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0E2236"/>
      <stop offset="0.55" stop-color="#0A1826"/>
      <stop offset="1" stop-color="#050C14"/>
    </linearGradient>
    <radialGradient id="brilho" cx="0.58" cy="0.46" r="0.6">
      <stop offset="0" stop-color="#3C8FD0" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#3C8FD0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fio" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#2D6FA8"/>
      <stop offset="0.5" stop-color="#9AD8FA"/>
      <stop offset="1" stop-color="#60B9E8"/>
    </linearGradient>
    <clipPath id="pagina"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath>
  </defs>
  <rect width="${VW}" height="${VH}" fill="#F4F3EF"/>
  <g transform="translate(${M},${M})">
    <g clip-path="url(#pagina)">
      <rect width="${W}" height="${H}" fill="url(#fundo)"/>
      <rect width="${W}" height="${H}" fill="url(#brilho)"/>
      ${lines}
    </g>
  </g>
  ${crop(M, M, -1, -1)}${crop(M + W, M, 1, -1)}${crop(M, M + H, -1, 1)}${crop(M + W, M + H, 1, 1)}
  ${reg(VW / 2, M / 2)}${reg(VW / 2, VH - M / 2)}
  ${cmyk(M + 60, VH - M / 2 - 17, false)}
  ${cmyk(VW - M / 2 - 17, M + 60, true)}
</svg>
`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, svg);
console.log('V01 gerado em', out, `(${(svg.length / 1024).toFixed(1)} KB)`);
