// Gate 1 — Captura do ERP real em SANDBOX descartável (dados fictícios).
// Regras: somente 127.0.0.1, nunca a porta 3300; confirma o cabeçalho X-Grafica-Instance=SANDBOX
// antes de qualquer ação; bloqueia qualquer requisição fora da sandbox e das CDNs que o ERP já usa;
// nunca fotografa a tela de login.
//
// Uso:
//   ERP_SANDBOX_URL=http://127.0.0.1:4310 SANDBOX_CREDS=<arquivo .env da sandbox> node scripts/capture-erp.mjs
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '..');
const BASE = process.env.ERP_SANDBOX_URL || 'http://127.0.0.1:4310';
const OUT = resolve(ROOT, 'evidence/erp');
const DL = resolve(OUT, 'downloads');
mkdirSync(DL, { recursive: true });

// ---------- Travas de segurança ----------
const u = new URL(BASE);
if (u.hostname !== '127.0.0.1' || u.port === '3300' || u.port === '') {
  throw new Error(`Recusado: ${BASE} não é a sandbox em loopback.`);
}
const st = await fetch(`${BASE}/api/status`);
if (st.headers.get('x-grafica-instance') !== 'SANDBOX') {
  throw new Error('Recusado: a instância não se identifica como SANDBOX.');
}
const creds = Object.fromEntries(
  readFileSync(process.env.SANDBOX_CREDS, 'utf8').trim().split(/\r?\n/).map((l) => l.split('=')),
);
const CDN_OK = ['cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

const log = { base: BASE, inicio: new Date().toISOString(), capturas: [], verificacoes: {}, rede: { permitidas: {}, bloqueadas: [] } };
const today = new Date();
const ymd = (d) => d.toISOString().slice(0, 10);

function sha(p) { return createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16); }

async function setup(context) {
  await context.route('**/*', (route) => {
    const r = new URL(route.request().url());
    const local = r.hostname === '127.0.0.1' && r.port === u.port;
    if (local || CDN_OK.includes(r.hostname) || r.protocol === 'data:' || r.protocol === 'blob:') {
      const k = local ? `sandbox:${u.port}` : r.hostname;
      log.rede.permitidas[k] = (log.rede.permitidas[k] || 0) + 1;
      return route.continue();
    }
    log.rede.bloqueadas.push(r.href);
    return route.abort();
  });
  // Espiões não invasivos: registram chamadas de bipe e impressão sem alterar o ERP.
  await context.addInitScript(() => {
    window.__evid = { osciladores: 0, prints: 0 };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const orig = AC.prototype.createOscillator;
      AC.prototype.createOscillator = function () { window.__evid.osciladores++; return orig.call(this); };
    }
    window.print = () => { window.__evid.prints++; };
  });
}

async function semToasts(page) {
  await page.waitForFunction(() => !document.getElementById('toast-container')?.children.length, null, { timeout: 12000 }).catch(() => {});
}
async function toastsAtuais(page) {
  return page.evaluate(() => [...(document.getElementById('toast-container')?.children || [])].map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
}

async function shot(page, id, modulo, acao, opts = {}) {
  if (!opts.keepToast) await semToasts(page);
  const file = join(OUT, `${id}.png`);
  if (opts.locator) await opts.locator.screenshot({ path: file });
  else await page.screenshot({ path: file, fullPage: !!opts.fullPage });
  const vp = page.viewportSize();
  log.capturas.push({ id, arquivo: `evidence/erp/${id}.png`, modulo, acao, viewport: `${vp.width}x${vp.height}@2x`, bytes: statSync(file).size, sha256_16: sha(file), quando: new Date().toISOString() });
  console.log('  ✓', id, '—', acao);
}

async function login(page, n = 1) {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const loginPage = page.locator('#login-page');
  if (!(await loginPage.isVisible())) await page.click('#btn-login-usuario');
  const perfil = { 1: 'ADMIN', 3: 'OPERADOR', 4: 'VENDEDOR' }[n];
  await page.click(`.btn-perfil-login[data-perfil="${perfil}"]`);
  // Substitui imediatamente as credenciais de demonstração pelas senhas aleatórias da sandbox.
  await page.fill('#login-email', creds[`SANDBOX_USER_${n}`]);
  await page.fill('#login-senha', creds[`SANDBOX_PASS_${n}`]);
  await page.press('#login-senha', 'Enter');
  await loginPage.waitFor({ state: 'hidden' });
  await page.waitForTimeout(600);
}

async function tab(page, nome) {
  await page.click(`button.nav-tab-btn[data-tab="${nome}"]`);
  await page.locator(`#section-${nome}`).waitFor({ state: 'visible' });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(700);
}

async function waitToast(page) {
  await page.waitForTimeout(500);
}

// ---------- Arte fictícia V01 em PNG para o upload ----------
const browser = await chromium.launch({ args: ['--lang=pt-BR'] });
{
  const p = await browser.newPage({ viewport: { width: 1720, height: 2340 } });
  const svg = readFileSync(resolve(ROOT, 'public/media/art/v01-folheto-a5.svg'), 'utf8');
  await p.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await p.locator('svg').screenshot({ path: join(DL, 'arte-demo-folheto-a5.png') });
  await p.close();
}

// ================= DESKTOP 1440×900 =================
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true, locale: 'pt-BR' });
await setup(ctx);
const page = await ctx.newPage();
page.on('dialog', (d) => d.accept());
await login(page, 1);

// ---- U01 Atendimento ----
console.log('U01 Atendimento');
await tab(page, 'atendimento');
const osPreview = (await page.textContent('#atend-numero-os-preview'))?.trim();
log.verificacoes.os_preview = osPreview;
await shot(page, 'U01-a-atendimento-vazio', 'Atendimento', 'Formulário de novo pedido com número de OS automático');
await page.selectOption('#ped-cliente-existente', { label: 'Padaria Exemplo' }).catch(async () => {
  await page.fill('#ped-cliente-nome', 'Padaria Exemplo');
});
await page.selectOption('#ped-servico-id', { label: 'Panfletos Promocionais' });
await page.fill('#ped-quantidade', '5');
await page.fill('#ped-dimensao-largura', '14.8');
await page.fill('#ped-dimensao-altura', '21');
await page.fill('#ped-material', 'Couché brilho 150 g');
await page.selectOption('#ped-acabamento-id', { label: 'Refile' });
await page.fill('#ped-observacoes', 'Folheto A5, 4×4 cores. Arte e dados de demonstração.');
await page.setInputFiles('#ped-arquivo-arte', join(DL, 'arte-demo-folheto-a5.png'));
const prazo = new Date(today.getTime() + 3 * 86400000);
await page.fill('#ped-data-prometida', ymd(prazo));
await page.fill('#ped-hora-prometida', '17:00');
await page.fill('#ped-valor-total', '890,00').catch(() => page.fill('#ped-valor-total', '890'));
for (const sel of ['#ped-condicao-pagamento', '#ped-status-pagamento']) {
  const opts = await page.locator(`${sel} option`).evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
  if (opts.length) await page.selectOption(sel, opts[0]);
}
const prios = await page.locator('#ped-prioridade option').evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent.trim() })));
log.verificacoes.prioridades = prios.map((p) => p.t);
const alta = prios.find((p) => /alta/i.test(p.t)) || prios[0];
await page.selectOption('#ped-prioridade', alta.v);
await shot(page, 'U01-b-atendimento-preenchido', 'Atendimento', 'Pedido fictício preenchido: cliente, serviço, material, acabamento, valor, prazo, prioridade, arte');
await shot(page, 'U01-b2-atendimento-form', 'Atendimento', 'Formulário (recorte do elemento)', { locator: page.locator('#form-novo-pedido') });
// Página inteira + coordenadas reais dos campos (para destaques HTML alinhados na landing)
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await shot(page, 'U01-f-atendimento-preenchido-full', 'Atendimento', 'Página inteira com pedido fictício preenchido', { fullPage: true });
{
  const campos = {
    os: '#atend-numero-os-preview', cliente: '#ped-cliente-existente', servico: '#ped-servico-id', quantidade: '#ped-quantidade',
    material: '#ped-material', acabamento: '#ped-acabamento-id', arte: '#ped-arquivo-arte', prazo: '#ped-data-prometida',
    valor: '#ped-valor-total', prioridade: '#ped-prioridade', gerar: '#btn-ped-submit', form: '#form-novo-pedido',
  };
  const boxes = {};
  for (const [k, sel] of Object.entries(campos)) {
    boxes[k] = await page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }; });
  }
  const doc = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  writeFileSync(join(OUT, 'U01-f-boxes.json'), JSON.stringify({ viewport: { w: 1440, h: 900 }, documento: doc, campos: boxes }, null, 2));
}
const [resp] = await Promise.all([
  page.waitForResponse((r) => r.url().includes('/api/pedidos') && r.request().method() === 'POST'),
  page.click('#btn-ped-submit'),
]);
const criado = await resp.json();
log.verificacoes.pedido_criado = { status: resp.status(), numero_os: criado?.pedido?.numero_os || criado?.numero_os || null, arte: criado?.pedido?.arquivo_arte || null };
await page.waitForTimeout(900);
await shot(page, 'U01-c-atendimento-os-gerada', 'Atendimento', 'Pedido salvo, OS gerada automaticamente (toast de confirmação)', { keepToast: true });
const OS = log.verificacoes.pedido_criado.numero_os || osPreview;
console.log('  OS criada:', OS);

// ---- U02 Produção / Kanban ----
console.log('U02 Produção');
await tab(page, 'kanban');
await shot(page, 'U02-a-kanban', 'Produção', 'Kanban com as cinco etapas reais');
log.verificacoes.etapas = await page.locator('[data-etapa-id]').evaluateAll((cs) => cs.map((c) => c.querySelector('h3,h4,span,div')?.textContent.trim().split('\n')[0]));
await page.fill('#kanban-busca', OS);
await page.waitForTimeout(600);
await shot(page, 'U02-b-kanban-busca', 'Produção', `Busca pela ${OS}`);
await page.fill('#kanban-busca', '');
await page.waitForTimeout(400);
const card = () => page.locator('[draggable="true"]', { hasText: OS }).first();
const moves = [];
for (const etapa of [2, 3, 4, 5]) {
  const zone = page.locator(`[data-etapa-id="${etapa}"] [data-drop-zone]`);
  const [mv] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/mover'), { timeout: 8000 }).catch(() => null),
    card().dragTo(zone),
  ]);
  await page.waitForTimeout(900);
  moves.push({ etapa, http: mv ? mv.status() : 'sem resposta', toasts: await toastsAtuais(page) });
  await shot(page, `U02-c${etapa}-kanban-etapa-${etapa}`, 'Produção', `${OS} movida por arrastar para a etapa ${etapa}`);
}
log.verificacoes.movimentos_kanban = moves;
// Detalhes + impressão da OS
await card().locator('button[title="Visualizar pedido"]').click().catch(() => card().click());
await page.waitForTimeout(800);
await shot(page, 'U02-d-kanban-detalhes', 'Produção', `Detalhes da ${OS} com histórico e botão de impressão`);
{
  const painel = page.locator('div', { has: page.getByText(`Detalhes - ${OS}`, { exact: true }) }).filter({ hasText: 'Arte Final Anexada' }).last();
  await shot(page, 'U02-d2-os-detalhes-recorte', 'Produção', `Painel de detalhes da ${OS} (recorte)`, { locator: painel });
}
const popupP = page.waitForEvent('popup', { timeout: 6000 }).catch(() => null);
await page.locator('button:visible', { hasText: /imprimir/i }).last().click().catch((e) => { log.verificacoes.impressao_os_erro = String(e).slice(0, 200); });
const popup = await popupP;
if (popup) {
  await popup.waitForLoadState('load');
  await popup.waitForTimeout(600);
  const pp = join(OUT, 'U02-e-os-impressao.png');
  await popup.screenshot({ path: pp, fullPage: true });
  log.capturas.push({ id: 'U02-e-os-impressao', arquivo: 'evidence/erp/U02-e-os-impressao.png', modulo: 'Produção', acao: 'Janela de impressão da OS (window.print)', bytes: statSync(pp).size, sha256_16: sha(pp) });
  log.verificacoes.impressao_os = { popup: true, prints: await popup.evaluate(() => window.__evid?.prints ?? null) };
  await popup.close();
} else log.verificacoes.impressao_os = { popup: false };
await page.keyboard.press('Escape');
await page.reload({ waitUntil: 'networkidle' });

// ---- U03 Lançamento rápido ----
console.log('U03 Lançamento');
await tab(page, 'operador');
const hora = new Date().getHours();
const esperado = hora >= 6 && hora < 14 ? '1' : hora >= 14 && hora < 22 ? '2' : '3';
log.verificacoes.turno_automatico = { hora_local: hora, esperado, campo: await page.inputValue('#op-turno-id'), badge: (await page.textContent('#op-badge-turno'))?.trim() };
await shot(page, 'U03-a-lancamento', 'Lançamento rápido', 'Tela do operador com turno identificado pelo horário');
await page.locator('#op-materiais-grid').getByText('Panfletos Promocionais').first().click();
const opSel = await page.locator('#op-operador-id option').evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
if (opSel.length && !(await page.inputValue('#op-operador-id'))) await page.selectOption('#op-operador-id', opSel[0]);
await page.click('[data-incremento="100"]');
await page.click('[data-incremento="50"]');
await page.click('[data-incremento="10"]');
log.verificacoes.incrementos = { botoes: await page.locator('[data-incremento]').evaluateAll((b) => b.map((x) => x.dataset.incremento)), quantidade_apos_100_50_10: await page.inputValue('#op-quantidade') };
await shot(page, 'U03-b-lancamento-quantidade', 'Lançamento rápido', 'Material selecionado e quantidade montada com +100, +50, +10');
const [pr] = await Promise.all([
  page.waitForResponse((r) => r.url().includes('/api/producao') && r.request().method() === 'POST', { timeout: 8000 }).catch(() => null),
  page.press('#op-quantidade', 'Enter'),
]);
await page.waitForTimeout(300);
log.verificacoes.enter_registra = { http: pr ? pr.status() : 'sem resposta', osciladores_bipe: await page.evaluate(() => window.__evid.osciladores) };
log.verificacoes.enter_registra.toasts = await toastsAtuais(page);
await shot(page, 'U03-c-lancamento-confirmado', 'Lançamento rápido', 'Registro por Enter com confirmação visual (toast)', { keepToast: true });
await page.waitForTimeout(1500);
await shot(page, 'U03-d-lancamento-recentes', 'Lançamento rápido', 'Tela após o registro', { fullPage: true });

// ---- U04 Histórico ----
console.log('U04 Histórico');
await tab(page, 'historico');
await shot(page, 'U04-a-historico', 'Histórico', 'Histórico de lançamentos (30 dias)');
await page.click('.btn-hist-periodo[data-dias="7"]');
await page.waitForTimeout(700);
await shot(page, 'U04-b-historico-7dias', 'Histórico', 'Filtro por período: 7 dias');
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('text=Exportar Excel (.xlsx)')]);
if (dl) { const f = join(DL, dl.suggestedFilename()); await dl.saveAs(f); log.verificacoes.export_excel = { arquivo: dl.suggestedFilename(), bytes: statSync(f).size }; }
else log.verificacoes.export_excel = { arquivo: null };
await page.click('text=Imprimir / PDF');
log.verificacoes.historico_imprimir_pdf = { chamadas_window_print: await page.evaluate(() => window.__evid.prints) };
await page.locator('button[title="Editar lançamento"]').first().click();
await page.waitForTimeout(700);
await shot(page, 'U04-c-historico-correcao', 'Histórico', 'Correção de lançamento (modal de edição)');
await page.keyboard.press('Escape');
await page.reload({ waitUntil: 'networkidle' });

// ---- U05 Painel de gestão ----
console.log('U05 Gestão');
await tab(page, 'dashboard');
await page.waitForTimeout(1500);
await shot(page, 'U05-a-gestao', 'Gestão', 'Painel de gestão (topo)');
await shot(page, 'U05-b-gestao-completo', 'Gestão', 'Painel de gestão (página inteira)', { fullPage: true });

// ---- U06 Equipe ----
console.log('U06 Equipe');
await tab(page, 'equipe');
await shot(page, 'U06-a-equipe', 'Equipe', 'Operadores, funções e turnos');
await shot(page, 'U06-b-equipe-completo', 'Equipe', 'Equipe (página inteira)', { fullPage: true });

// ---- U07 Configurações ----
console.log('U07 Configurações');
await tab(page, 'configuracoes');
await shot(page, 'U07-a-config-catalogo', 'Configurações', 'Catálogo: materiais, serviços, acabamentos', { fullPage: true });
for (const [aba, id, desc] of [['config-usuarios', 'U07-b-config-usuarios', 'Usuários e perfis'], ['config-auditoria', 'U07-c-config-auditoria', 'Log de auditoria'], ['config-backups', 'U07-d-config-backups', 'Backups, exportação JSON e restauração']]) {
  // No estado atual (alterações não commitadas), o menu "Seções" não tem script que o abra.
  // Tentamos o caminho real; se o diálogo não abrir, exibimos a subseção via DOM e registramos isso.
  await page.click('#btn-menu-configuracoes');
  await page.waitForTimeout(300);
  const btn = page.locator(`button.opcao-configuracoes[aria-controls="${aba}"]`);
  let acesso = 'menu real';
  if (await btn.isVisible()) {
    await btn.click();
  } else {
    acesso = 'DOM: menu sem comportamento no working tree; subseção exibida via script de captura';
    await page.evaluate((alvo) => {
      for (const id of ['config-catalogo', 'config-usuarios', 'config-auditoria', 'config-backups']) {
        const el = document.getElementById(id);
        if (el) el.hidden = id !== alvo;
        if (el && id !== alvo) el.style.display = 'none'; else if (el) el.style.display = '';
      }
    }, aba);
  }
  (log.verificacoes.config_acesso ||= {})[aba] = acesso;
  await page.waitForTimeout(800);
  await shot(page, id, 'Configurações', `${desc} [acesso: ${acesso.split(':')[0]}]`, { fullPage: true });
}
// Exportação JSON (dados fictícios)
const [dj] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.locator('a,button', { hasText: /json/i }).first().click().catch(() => {})]);
if (dj) { const f = join(DL, dj.suggestedFilename()); await dj.saveAs(f); log.verificacoes.export_json = { arquivo: dj.suggestedFilename(), bytes: statSync(f).size }; }
else log.verificacoes.export_json = { arquivo: null };
await ctx.close();

// ================= MOBILE 390×844 =================
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR' });
await setup(m);
const mp = await m.newPage();
await login(mp, 1);
for (const [t, id] of [['atendimento', 'U01-m'], ['kanban', 'U02-m'], ['operador', 'U03-m'], ['dashboard', 'U05-m']]) {
  await mp.evaluate((n) => document.querySelector(`button.nav-tab-btn[data-tab="${n}"]`)?.click(), t);
  await mp.waitForTimeout(1200);
  await shot(mp, `${id}-${t}-mobile`, t, 'Variante mobile 390×844');
}
await m.close();
await browser.close();

// ---- Backup manual + restauração com cópia preventiva (somente sandbox, via API) ----
{
  const antes = await (await fetch(`${BASE}/api/backup`)).json();
  const criado = await (await fetch(`${BASE}/api/backup/criar`, { method: 'POST' })).json();
  const nome = criado?.arquivo || criado?.backup?.arquivo;
  const bin = await (await fetch(`${BASE}/api/backup/download/${encodeURIComponent(nome)}`)).arrayBuffer();
  const fd = new FormData();
  fd.append('backup_file', new Blob([bin]), nome);
  const rest = await fetch(`${BASE}/api/backup/restaurar`, { method: 'POST', body: fd });
  const depois = await (await fetch(`${BASE}/api/backup`)).json();
  const lista = (x) => (Array.isArray(x) ? x : x.backups || []).map((b) => b.arquivo || b.nome || b.name || JSON.stringify(b));
  log.verificacoes.backup_restauracao = {
    backups_antes: lista(antes).length,
    backup_manual: nome,
    restauracao_http: rest.status,
    backups_depois: lista(depois).length,
    obs: 'A restauração cria um backup PRE_RESTAURACAO antes de sobrescrever (ver server/routes/backup.js).',
  };
}

log.fim = new Date().toISOString();
writeFileSync(join(OUT, 'capture-log.json'), JSON.stringify(log, null, 2));
console.log('\nVerificações:', JSON.stringify(log.verificacoes, null, 2));
console.log('Rede:', JSON.stringify(log.rede, null, 2));
