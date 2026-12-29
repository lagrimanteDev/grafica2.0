import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

// Fase 6 do plano: critérios V13, V15, V16 e V17.
const EV = 'evidence/landing/qualidade';
mkdirSync(EV, { recursive: true });

const abrir = async (page: Page, url = '/') => {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
};
/** Percorre a página inteira, para disparar o carregamento sob demanda. */
const rolarTudo = async (page: Page) => {
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= alto; y += 400) {
    await page.evaluate((y) => scrollTo(0, y), y);
    await page.waitForTimeout(40);
  }
  await page.waitForLoadState('networkidle');
};
const quebradas = (page: Page) => page.evaluate(() => [...document.images]
  .filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth && i.offsetParent !== null)
  .map((i) => i.getAttribute('src')));

test.describe('V13 — acessibilidade automática', () => {
  for (const [nome, opcoes] of [
    ['estatico', { reducedMotion: 'reduce' as const }],
    ['mobile', { viewport: { width: 390, height: 844 } }],
    ['cinematografico', {}],
  ] as const) {
    test(`axe sem violações (${nome})`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opcoes, baseURL: 'http://127.0.0.1:4173' });
      const page = await ctx.newPage();
      await abrir(page);
      if (nome !== 'cinematografico') {
        await rolarTudo(page);
        await page.waitForTimeout(900);
      }
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
      const resumo = r.violations.map((v) => ({ id: v.id, impacto: v.impact, alvos: v.nodes.map((n) => n.target.join(' ')).slice(0, 6) }));
      writeFileSync(`${EV}/axe-${nome}.json`, JSON.stringify(resumo, null, 2));
      expect(resumo).toEqual([]);
      await ctx.close();
    });
  }
});

test.describe('V15 — telas e zoom', () => {
  for (const [nome, width, height] of [
    ['mobile-320', 320, 700], ['mobile-390', 390, 844], ['paisagem-844', 844, 390], ['tablet-768', 768, 1024],
    ['zoom200', 720, 450], ['baixo-1024x600', 1024, 600], ['largo-1920', 1920, 1080],
  ] as const) {
    test(`${nome}: sem overflow e sem imagem quebrada`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await abrir(page);
      await rolarTudo(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await quebradas(page)).toEqual([]);
      await page.screenshot({ path: `${EV}/${nome}.png`, fullPage: !(await page.evaluate(() => document.documentElement.classList.contains('cine'))) });
    });
  }

  test('cinematográfico em 1024×600: texto do capítulo cabe na janela', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 600 });
    await abrir(page);
    await page.mouse.wheel(0, 2);
    await page.waitForLoadState('networkidle');
    for (const id of ['lancamento', 'historico', 'gestao', 'equipe', 'configuracoes']) {
      await page.evaluate((id) => (window as unknown as { __epaCap: Record<string, { irPara(p: number): number }> }).__epaCap[id].irPara(0.8), id);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${EV}/baixo-${id}.png` });
      const caixa = await page.evaluate((id) => {
        const s = document.getElementById(`${id}-conteudo`)!;
        const partes = [...s.querySelectorAll<HTMLElement>('.cap-num, h2, .cap-apoio, .passos li')]
          .filter((e) => Number(getComputedStyle(e).opacity) > 0.5).map((e) => e.getBoundingClientRect());
        return { topo: Math.min(...partes.map((r) => r.top)), base: Math.max(...partes.map((r) => r.bottom)) };
      }, id);
      expect(caixa.topo, id).toBeGreaterThanOrEqual(0);
      expect(caixa.base, id).toBeLessThanOrEqual(600);
    }
  });
});

test.describe('V16 — falhas e rede lenta', () => {
  for (const modo of ['cinematografico', 'mobile'] as const) {
    test(`toda a mídia falhando (${modo}): texto continua e nada de erro de script`, async ({ page }) => {
      const erros: string[] = [];
      page.on('pageerror', (e) => erros.push(String(e)));
      if (modo === 'mobile') await page.setViewportSize({ width: 390, height: 844 });
      await page.route(/\/media\/|\/assets\/.*\.(webp|jpg)/, (r) => r.abort());
      await abrir(page);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.screenshot({ path: `${EV}/sem-midia-${modo}-hero.png` });
      await rolarTudo(page);
      await page.screenshot({ path: `${EV}/sem-midia-${modo}-fim.png` });
      expect(erros).toEqual([]);
    });
  }

  test('imagens lentas: título e CTA aparecem antes da mídia', async ({ page }) => {
    await page.route(/\.(webp|jpg)$/, async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 2000 });
    await expect(page.getByRole('link', { name: 'Conheça o sistema' })).toBeVisible({ timeout: 2000 });
    await page.screenshot({ path: `${EV}/rede-lenta.png` });
  });
});

test.describe('V17 — peso', () => {
  for (const [nome, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]] as const) {
    test(`carga inicial ${nome}: não baixa as telas de todos os capítulos`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const arquivos: { url: string; kb: number }[] = [];
      page.on('requestfinished', async (r) => {
        const s = await r.sizes();
        arquivos.push({ url: new URL(r.url()).pathname, kb: Math.round(s.responseBodySize / 1024) });
      });
      await abrir(page);
      await page.waitForTimeout(1500);
      const total = arquivos.reduce((s, a) => s + a.kb, 0);
      writeFileSync(`${EV}/peso-${nome}.json`, JSON.stringify({ totalKb: total, arquivos }, null, 2));
      expect(arquivos.filter((a) => /u0[4-7]-/.test(a.url)).map((a) => a.url)).toEqual([]);
    });
  }
});

test.describe('V05/V15 — tela do sistema centralizada em qualquer janela', () => {
  for (const [width, height] of [[1024, 600], [1280, 720], [1366, 768], [1440, 900], [1536, 730], [1920, 1080]]) {
    test(`${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await abrir(page);
      await page.mouse.wheel(0, 2);
      await page.waitForLoadState('networkidle');
      const desvios: Record<string, number> = {};
      for (const [id, p] of [['atendimento', 0.7], ['producao', 0.5], ['lancamento', 0.5], ['historico', 0.5], ['gestao', 0.5], ['equipe', 0.5], ['configuracoes', 0.5]] as const) {
        await page.evaluate(([id, p]) => {
          const w = window as unknown as Record<string, any>;
          const g = id === 'atendimento' ? w.__epa : id === 'producao' ? w.__epaProducao : w.__epaCap[id];
          g.irPara(p);
        }, [id, p] as const);
        await page.waitForTimeout(800);
        desvios[id] = await page.evaluate((id) => {
          const j = id === 'atendimento' ? document.getElementById('jornada')! : document.getElementById(`${id}-conteudo`)?.closest('.jornada') ?? document.getElementById('jornada-producao')!;
          const r = j.querySelector('.moldura')!.getBoundingClientRect();
          return Math.round(r.top + r.height / 2 - innerHeight / 2);
        }, id);
      }
      for (const [id, d] of Object.entries(desvios)) expect.soft(Math.abs(d), `${id}: ${d}px fora do centro`).toBeLessThanOrEqual(4);
    });
  }
});
