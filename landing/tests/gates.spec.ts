import { test, expect, type Page } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';

const EV = 'evidence/landing';
mkdirSync(`${EV}/tests`, { recursive: true });

type Epa = { progresso(): number; irPara(p: number): number; camadasFaltando(): string[] };
declare global { interface Window { __epa: Epa } }

const ORIGEM = 'http://127.0.0.1:4173';

/** Abre a página registrando toda a rede e os erros de console. */
async function abrir(page: Page, url = '/') {
  const rede: string[] = [];
  const erros: string[] = [];
  page.on('request', (r) => rede.push(r.url()));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { rede, erros };
}
async function irPara(page: Page, p: number) {
  await page.evaluate((p) => window.__epa.irPara(p), p);
  await page.waitForTimeout(800);
}
/** Estado visual resumido (independente de pixels) para comparar ida e volta. */
async function estado(page: Page) {
  return page.evaluate(() => {
    const op = (s: string) => Number(getComputedStyle(document.querySelector(s)!).opacity).toFixed(2);
    const passo = [...document.querySelectorAll<HTMLElement>('.passos li')].findIndex((li) => Number(getComputedStyle(li).opacity) > 0.5) + 1;
    return { hero: op('.hero-texto'), macro: op('.cam-macro'), ui: op('.moldura'), capitulo: op('.capitulo'), final: op('.tela-final'), passo };
  });
}

test.describe('Gate 2 — hero', () => {
  test('desktop 1440×900: texto real, CTA, modo cinematográfico, comparação com a referência', async ({ page }) => {
    const { rede, erros } = await abrir(page);
    await expect(page.locator('html')).toHaveClass(/cine/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sua gráfica. Sob controle.');
    await expect(page.getByText('Do pedido à retirada.')).toBeVisible();
    const cta = page.getByRole('link', { name: 'Conheça o sistema' });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', '#atendimento');
    await page.screenshot({ path: `${EV}/tests/hero-1440.png` });

    // Lado a lado: referência aprovada × implementação (mesma escala)
    const ref = readFileSync(`${EV}/ref/HERO_APROVADO.png`).toString('base64');
    const impl = readFileSync(`${EV}/tests/hero-1440.png`).toString('base64');
    const cmp = await page.context().newPage();
    await cmp.setViewportSize({ width: 1460, height: 470 });
    await cmp.setContent(`<body style="margin:0;background:#111;display:flex;gap:20px;font:14px sans-serif;color:#ccc">
      <figure style="margin:0;width:720px"><img style="width:720px" src="data:image/png;base64,${ref}"><figcaption>HERO_APROVADO.png (referência)</figcaption></figure>
      <figure style="margin:0;width:720px"><img style="width:720px" src="data:image/png;base64,${impl}"><figcaption>Implementação — build local, 1440×900</figcaption></figure></body>`);
    await cmp.screenshot({ path: `${EV}/tests/comparacao-hero-1440.png` });
    await cmp.close();

    expect(rede.every((u) => u.startsWith(ORIGEM) || u.startsWith('data:'))).toBe(true);
    expect(erros).toEqual([]);
  });

  test('mobile 390×844: estático, sem pin, conteúdo legível, sem overflow', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const { erros } = await abrir(page);
    await expect(page.locator('html')).not.toHaveClass(/cine/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.screenshot({ path: `${EV}/tests/hero-390.png` });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(sw).toBeLessThanOrEqual(390);
    await page.getByRole('heading', { name: 'Tudo começa com um pedido.' }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${EV}/tests/atendimento-390.png` });
    expect(erros).toEqual([]);
    await ctx.close();
  });
});

test.describe('Gate 3 — Hero → Papel → Atendimento', () => {
  test('scrub determinístico para frente e para trás', async ({ page }) => {
    await abrir(page);
    await page.mouse.wheel(0, 2);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => window.__epa.camadasFaltando())).toEqual([]);

    const pontos = [0, 0.18, 0.3, 0.42, 0.5, 0.56, 0.61, 0.66, 0.71, 0.77, 0.85, 0.94, 1];
    const ida: Record<string, unknown> = {};
    for (const p of pontos) { await irPara(page, p); ida[p] = await estado(page); }
    for (const p of [...pontos].reverse()) { await irPara(page, p); expect(await estado(page), `p=${p}`).toEqual(ida[p]); }

    // Marcos da narrativa
    expect(ida[0]).toMatchObject({ hero: '1.00', ui: '0.00', passo: 0 });
    expect(ida[0.3]).toMatchObject({ macro: '1.00', hero: '0.00' });
    expect(ida[0.56]).toMatchObject({ ui: '1.00', capitulo: '1.00', passo: 1 });
    expect(ida[0.66]).toMatchObject({ passo: 3 });
    expect(ida[0.77]).toMatchObject({ passo: 5 });
    expect(ida[1]).toMatchObject({ ui: '0.00', capitulo: '0.00' });
  });

  test('âncora "O sistema" cai no capítulo Atendimento e a rolagem é nativa', async ({ page }) => {
    await abrir(page);
    await page.getByRole('navigation').getByRole('link', { name: 'O sistema' }).click();
    await page.waitForTimeout(1000);
    const p = await page.evaluate(() => window.__epa.progresso());
    expect(p).toBeGreaterThan(0.58);
    expect(p).toBeLessThan(0.62);
    await expect(page.getByRole('heading', { name: 'Tudo começa com um pedido.' })).toBeVisible();
    // URL com hash ao carregar também posiciona
    await page.goto('/#atendimento', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => window.__epa.progresso())).toBeGreaterThan(0.55);
    // Rolagem nativa: o documento é mais alto que a viewport e scrollY muda com a roda
    const y0 = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(y0);
  });

  test('resize mantém o estado coerente', async ({ page }) => {
    const { erros } = await abrir(page);
    await irPara(page, 0.61);
    await page.setViewportSize({ width: 1280, height: 760 });
    await page.waitForTimeout(800);
    await irPara(page, 0.61);
    expect(await estado(page)).toMatchObject({ ui: '1.00', passo: 2 });
    await page.screenshot({ path: `${EV}/tests/resize-1280x760-p061.png` });
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(800);
    await irPara(page, 0.61);
    expect(await estado(page)).toMatchObject({ ui: '1.00', passo: 2 });
    await page.screenshot({ path: `${EV}/tests/resize-1920x1080-p061.png` });
    expect(erros).toEqual([]);
  });

  test('movimento reduzido (preferência do sistema): sem palco fixo, conteúdo completo', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await abrir(page);
    await expect(page.locator('html')).toHaveClass(/reduced/);
    await expect(page.locator('html')).not.toHaveClass(/cine/);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.palco')!).position)).not.toBe('sticky');
    for (const t of ['Cliente e contato no mesmo cadastro.', 'Número da OS gerado automaticamente.']) await expect(page.locator('.passos').getByText(t)).toBeVisible();
    for (const img of await page.locator('.cap-figura img').all()) await expect(img).toBeVisible();
    await page.screenshot({ path: `${EV}/tests/reduzido-1440.png`, fullPage: true });
    await ctx.close();
  });

  test('botão "Reduzir movimento" alterna e persiste na sessão', async ({ page }) => {
    await abrir(page);
    const btn = page.getByRole('button', { name: 'Reduzir movimento' });
    await expect(btn).toHaveAttribute('aria-pressed', 'false');
    await Promise.all([page.waitForEvent('load'), btn.click()]);
    await expect(page.locator('html')).toHaveClass(/reduced/);
    await expect(page.getByRole('button', { name: 'Reduzir movimento' })).toHaveAttribute('aria-pressed', 'true');
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Reduzir movimento' }).click()]);
    await expect(page.locator('html')).toHaveClass(/cine/);
  });

  test('sem JavaScript o conteúdo e os links continuam disponíveis', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tudo começa com um pedido.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'O sistema, módulo a módulo.' })).toBeVisible();
    await page.screenshot({ path: `${EV}/tests/sem-js-1440.png`, fullPage: true });
    // nenhum link interno aponta para id inexistente
    const quebrados = await page.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
      .map((a) => a.getAttribute('href')!.slice(1)).filter((id) => id && !document.getElementById(id)));
    expect(quebrados).toEqual([]);
    await ctx.close();
  });

  test('rede: só a própria origem — nenhuma chamada externa, nem ao ERP (3300/4310)', async ({ page }) => {
    const { rede } = await abrir(page);
    await page.mouse.wheel(0, 2);
    for (const p of [0.3, 0.6, 1]) await irPara(page, p);
    const fora = rede.filter((u) => !u.startsWith(ORIGEM) && !u.startsWith('data:'));
    expect(fora).toEqual([]);
    expect(rede.some((u) => /:(3300|4310)\b/.test(u))).toBe(false);
  });

  test('teclado: skip link primeiro, foco sempre visível e em elemento visível', async ({ page }) => {
    await abrir(page);
    const vistos: string[] = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        let vis = true; for (let n: HTMLElement | null = el; n; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden' || c.opacity === '0') vis = false; }
        return { txt: (el.textContent || '').trim().slice(0, 40), outline: cs.outlineStyle, vis, w: r.width, h: r.height };
      });
      vistos.push(info.txt);
      expect(info.vis, `foco em "${info.txt}" está oculto`).toBe(true);
      expect(info.outline).not.toBe('none');
      expect(Math.min(info.w, info.h)).toBeGreaterThanOrEqual(24);
    }
    expect(vistos[0]).toBe('Pular para a lista de recursos');
  });

  for (const w of [320, 360, 768, 1024, 1280, 1920]) {
    test(`sem overflow horizontal em ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: w < 768 ? 740 : 900 });
      await abrir(page);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw).toBeLessThanOrEqual(w);
    });
  }
});

test.describe('Capítulo 03 — Produção', () => {
  const irProducao = async (page: Page, p: number) => {
    await page.evaluate((p) => (window as unknown as { __epaProducao: Epa }).__epaProducao.irPara(p), p);
    await page.waitForTimeout(900);
  };
  const estadoProducao = (page: Page) => page.evaluate(() => {
    const visivel = (s: string) => [...document.querySelectorAll(s)].map((e) => Number(getComputedStyle(e).opacity) > 0.5);
    return {
      passo: visivel('.k-passos li').lastIndexOf(true) + 1,
      etapa: visivel('.k-quadro').lastIndexOf(true) + 1,
      impressa: visivel('.k-impressa')[0],
    };
  });

  test('a OS percorre as cinco etapas, ida e volta', async ({ page }) => {
    const { erros } = await abrir(page);
    await page.mouse.wheel(0, 2);
    await page.waitForLoadState('networkidle');
    // meio de cada um dos sete passos
    const esperado = [[0.23, 1, 1], [0.32, 2, 1], [0.44, 3, 2], [0.54, 4, 3], [0.64, 5, 4], [0.74, 6, 5], [0.85, 7, 5]];
    for (const [p, passo, etapa] of [...esperado, ...[...esperado].reverse()]) {
      await irProducao(page, p);
      expect(await estadoProducao(page), `p=${p}`).toEqual({ passo, etapa, impressa: passo === 7 });
      await page.screenshot({ path: `${EV}/tests/producao-passo-${passo}.png` });
    }
    expect(erros).toEqual([]);
  });

  test('âncora #producao posiciona no capítulo', async ({ page }) => {
    await abrir(page, '/#producao');
    await page.waitForTimeout(1200);
    await expect(page.getByRole('heading', { name: 'Precisão em cada etapa.' })).toBeVisible();
  });
});

test('Capítulo 03 — cartão e folha da OS mantêm o tamanho próprio', async ({ page }) => {
  await abrir(page);
  await page.mouse.wheel(0, 2);
  await page.waitForLoadState('networkidle');
  const medidas = await page.evaluate(() => {
    const e = (s: string) => document.querySelector<HTMLElement>(s)!;
    return { cartao: e('.k-cartao').offsetWidth, folha: e('.k-impressa').offsetWidth, moldura: e('.k-moldura').offsetWidth };
  });
  expect(medidas.cartao).toBe(199);
  expect(medidas.folha).toBeLessThan(medidas.moldura * 0.8);
});

test.describe('Capítulos 04 a 10', () => {
  const capitulos = { lancamento: 3, historico: 3, gestao: 2, equipe: 1, configuracoes: 4 };

  for (const [id, n] of Object.entries(capitulos)) {
    test(`${id}: cada passo mostra a própria tela, ida e volta`, async ({ page }) => {
      const { erros } = await abrir(page);
      const indices = [...Array(n).keys()];
      for (const i of [...indices, ...[...indices].reverse()]) {
        await page.evaluate(([id, p]) => (window as unknown as { __epaCap: Record<string, Epa> }).__epaCap[id as string].irPara(p as number),
          [id, 0.13 + (i + 0.6) * (0.77 / n)] as const);
        await page.waitForTimeout(900);
        const estado = await page.evaluate((id) => {
          const j = document.getElementById(`${id}-conteudo`)!.closest('.jornada-s')!;
          const visivel = (s: string) => [...j.querySelectorAll(s)].map((e) => Number(getComputedStyle(e).opacity) > 0.5).lastIndexOf(true) + 1;
          const imgs = [...j.querySelectorAll<HTMLImageElement>('.s-quadro')];
          return { passo: visivel('.passos li'), tela: visivel('.s-quadro'), carregada: imgs.every((im) => im.naturalWidth > 0) };
        }, id);
        expect(estado, `${id} passo ${i + 1}`).toEqual({ passo: i + 1, tela: i + 1, carregada: true });
        await page.screenshot({ path: `${EV}/tests/${id}-${i + 1}.png` });
      }
      expect(erros).toEqual([]);
    });
  }

  test('fechamento: diferenciais e CTA que funciona', async ({ page }) => {
    await abrir(page, '/#demonstracao');
    await page.waitForTimeout(800);
    await expect(page.getByRole('link', { name: 'Rever funcionalidades' })).toBeVisible();
    await page.screenshot({ path: `${EV}/tests/fecho-10.png` });
    await page.locator('#diferenciais').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${EV}/tests/fecho-09.png` });
    await page.getByRole('link', { name: 'Rever funcionalidades' }).click();
    await page.waitForTimeout(1200);
    await expect(page.getByRole('heading', { name: 'Tudo começa com um pedido.' })).toBeVisible();
  });
});
