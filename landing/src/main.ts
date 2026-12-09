import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/inter/latin-300.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-800.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './styles/main.css';
import './styles/film.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import boxes from './data/u01-boxes.json';

type Caixa = { x: number; y: number; w: number; h: number };
const root = document.documentElement;
const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => Array.from(el.querySelectorAll(s)) as T[];
const urlDe = (rel: string) => new URL(rel, document.baseURI).href;

/* ---------- Preferência de movimento (persistida na sessão) ---------- */
const btnMov = $<HTMLButtonElement>('.btn-movimento');
if (btnMov) {
  const reduzidoManual = sessionStorage.getItem('epa-reduzir-movimento') === '1';
  btnMov.setAttribute('aria-pressed', String(root.classList.contains('reduced')));
  btnMov.addEventListener('click', () => {
    if (reduzidoManual) sessionStorage.removeItem('epa-reduzir-movimento');
    else sessionStorage.setItem('epa-reduzir-movimento', '1');
    location.reload();
  });
}

const cine = root.classList.contains('cine');

if (!cine) {
  /* Mobile / tablet / movimento reduzido: conteúdo estático, revelação leve (exceto reduzido) */
  if (!root.classList.contains('reduced') && 'IntersectionObserver' in window) {
    const alvos = $$('.capitulo > *, .modulos > div, .diferenciais li');
    alvos.forEach((a) => a.classList.add('revela'));
    const io = new IntersectionObserver((ents) => {
      ents.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visivel'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    alvos.forEach((a) => io.observe(a));
  }
} else {
  iniciarFilme();
}

function iniciarFilme() {
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Âncora "#atendimento" aponta para o ponto certo da narrativa ---------- */
  const secAt = $('#atendimento');
  if (secAt) secAt.id = 'atendimento-conteudo';
  const jornada = $('#jornada')!;
  const batidas = $$('.batida');
  batidas.forEach((b) => { if (b.dataset.batida === 'atendimento') b.id = 'atendimento'; });
  const posicionarBatidas = () => {
    const H = jornada.offsetHeight, vh = innerHeight;
    batidas.forEach((b) => { b.style.top = `${Number(b.dataset.p) * (H - vh)}px`; });
  };

  /* ---------- Carregamento progressivo das camadas (após a primeira pintura) ---------- */
  const camadasFaltando = new Set<string>();
  const carregar = () => {
    $$<HTMLImageElement>('img[data-src]').forEach((img) => {
      const cam = img.closest('.cam');
      img.addEventListener('error', () => {
        // Fallback: camada ausente não quebra a cena; ela some e a timeline segue com as demais
        cam?.classList.add('ausente');
        (cam as HTMLElement | null)?.style.setProperty('display', 'none');
        camadasFaltando.add(img.dataset.src!);
      }, { once: true });
      img.decoding = 'async';
      img.src = img.dataset.src!;
      img.removeAttribute('data-src');
    });
    root.style.setProperty('--mascara-rolos', `url("${urlDe('./media/layers/rollers-2560.webp')}")`);
    root.style.setProperty('--img-wipe', `url("${urlDe('./media/scenes/m01-1920.webp')}")`);
  };
  let carregado = false;
  const carregarUmaVez = () => { if (!carregado) { carregado = true; carregar(); } };
  addEventListener('scroll', carregarUmaVez, { once: true, passive: true });
  ('requestIdleCallback' in window ? requestIdleCallback : (f: () => void) => setTimeout(f, 300))(carregarUmaVez);

  /* ---------- Câmera virtual dentro da janela do sistema ---------- */
  const janela = $('.janela')!;
  const tela = $('.tela')!;
  const realces = $('.realces')!;
  const campos = boxes.campos as Record<string, Caixa>;
  const doc = boxes.documento;
  const uniao = (...ks: string[]): Caixa => {
    const cs = ks.map((k) => campos[k]);
    const x = Math.min(...cs.map((c) => c.x)), y = Math.min(...cs.map((c) => c.y));
    const x2 = Math.max(...cs.map((c) => c.x + c.w)), y2 = Math.max(...cs.map((c) => c.y + c.h));
    return { x, y, w: x2 - x, h: y2 - y };
  };
  // Regiões reais (coordenadas medidas na captura do Gate 1)
  const regioes: Caixa[] = [
    uniao('os', 'cliente'),
    uniao('servico', 'quantidade', 'material', 'acabamento'),
    uniao('arte'),
    uniao('prazo', 'valor', 'prioridade'),
    uniao('gerar'),
  ];
  regioes.forEach((r) => {
    const d = document.createElement('div');
    d.className = 'realce';
    const p = 10;
    Object.assign(d.style, { left: `${r.x - p}px`, top: `${r.y - p}px`, width: `${r.w + 2 * p}px`, height: `${r.h + 2 * p}px` });
    realces.appendChild(d);
  });
  const elsRealce = $$('.realce', realces);

  // Estado da câmera em coordenadas do documento: centro (cx, cy) e zoom relativo ao "caber na largura"
  const cam = { cx: doc.w / 2, cy: 450, z: 1 };
  const alvo = (r: Caixa, folga = 1.5) => {
    const Ww = janela.clientWidth || 1, Wh = janela.clientHeight || 1, base = Ww / doc.w;
    const z = Math.min(Ww / (r.w * folga), Wh / (r.h * folga * 1.6)) / base;
    return { cx: r.x + r.w / 2, cy: r.y + r.h / 2, z: gsap.utils.clamp(1, 1.9, z) };
  };
  const renderCam = () => {
    const Ww = janela.clientWidth, Wh = janela.clientHeight, S = (Ww / doc.w) * cam.z;
    let tx = Ww / 2 - cam.cx * S, ty = Wh / 2 - cam.cy * S;
    tx = gsap.utils.clamp(Ww - doc.w * S, 0, tx);
    ty = gsap.utils.clamp(Math.min(0, Wh - doc.h * S), 0, ty);
    tela.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${S})`;
  };

  /* ---------- Timeline (progresso 0 → 1 = topo → fim da jornada) ---------- */
  const deslocamento = $('#deforma-papel feDisplacementMap');
  const passos = $$('.passos li');
  const moldura = $('.moldura')!;
  const centroFolha = () => ({ x: innerWidth * 0.66, y: innerHeight * 0.68 }); // folha sobre a mesa (M02)
  // Posição de repouso da moldura (CSS, sem transformação do GSAP): calculada pelo layout, não pelo rect
  const medirMoldura = () => {
    const w = moldura.offsetWidth;
    const margem = parseFloat(getComputedStyle(moldura).right) || 0;
    const cx = innerWidth - margem - w / 2, cy = innerHeight / 2;
    deltaBase = { x: centroFolha().x - cx, y: centroFolha().y - cy };
  };
  let deltaBase = { x: 0, y: 0 };
  medirMoldura();

  const tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });

  // 0.04–0.12 — texto do hero sai
  tl.to('.hero-texto', { autoAlpha: 0, y: -60, duration: 0.08, ease: 'power1.in' }, 0.04)
    .to('.role', { autoAlpha: 0, duration: 0.04 }, 0.03);

  // 0.06–0.30 — dolly até o nip: camadas com velocidades diferentes (profundidade)
  tl.to('.cam-fundo', { scale: 2.35, duration: 0.24, ease: 'power2.in' }, 0.06)
    .to('.cam-rolos', { scale: 2.5, duration: 0.24, ease: 'power2.in' }, 0.06)
    .to('.cam-papel', { scale: 2.9, yPercent: 6, xPercent: -3, duration: 0.24, ease: 'power2.in' }, 0.06)
    .fromTo('.cam-rolos .brilho', { opacity: 0, backgroundPositionY: '0px' }, { opacity: 0.9, backgroundPositionY: '1680px', duration: 0.24 }, 0.06)
    .fromTo('.cam-luz', { opacity: 0, '--luz-x': '80%', '--luz-y': '40%' }, { opacity: 1, '--luz-x': '74%', '--luz-y': '62%', duration: 0.2 }, 0.08)
    .to('.cam-vinheta', { opacity: 1, duration: 0.2 }, 0.08);
  if (deslocamento) {
    tl.fromTo(deslocamento, { attr: { scale: 0 } }, { attr: { scale: 22 }, duration: 0.12, ease: 'sine.in' }, 0.1)
      .to(deslocamento, { attr: { scale: 4 }, duration: 0.1, ease: 'sine.out' }, 0.22);
  }

  // 0.24–0.32 — macro do papel (M01) toma o quadro
  // Oclusão, não dissolve: a folha "cresce" a partir da saída dos rolos e cobre o quadro
  tl.set('.cam-macro', { autoAlpha: 1, clipPath: 'polygon(74% 55%, 84% 53%, 80% 63%, 70% 65%)' }, 0.235)
    .fromTo('.cam-macro', { scale: 1.45 }, { scale: 1.05, duration: 0.085, ease: 'power2.out' }, 0.235)
    .to('.cam-macro', { clipPath: 'polygon(-25% -30%, 135% -40%, 125% 130%, -35% 140%)', duration: 0.07, ease: 'expo.in' }, 0.24)
    .to(['.cam-fundo', '.cam-rolos', '.cam-papel', '.cam-luz'], { autoAlpha: 0, duration: 0.01 }, 0.31);

  // 0.32–0.42 — match cut: o recorte da folha encolhe até a folha sobre a mesa (M02)
  tl.set('.cam-mesa', { autoAlpha: 1 }, 0.32)
    .fromTo('.cam-mesa', { scale: 1.12 }, { scale: 1, duration: 0.12, ease: 'power2.out' }, 0.32)
    .to('.cam-macro',
      { clipPath: 'polygon(61.7% 50.2%, 92.2% 57.1%, 76.1% 92.3%, 35.5% 74.7%)', scale: 1, duration: 0.08, ease: 'power3.inOut' }, 0.32)
    .to('.cam-macro', { autoAlpha: 0, duration: 0.03 }, 0.395)
    .to('.cam-vinheta', { opacity: 0.75, duration: 0.05 }, 0.36);

  // 0.40–0.46 — rótulo da OS
  tl.fromTo('.cam-os', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.04, ease: 'power2.out' }, 0.4)
    .to('.cam-os', { autoAlpha: 0, duration: 0.03 }, 0.47);

  // 0.44–0.54 — a interface emerge do lugar da folha e assume a tela
  tl.set('.cam-ui', { autoAlpha: 1 }, 0.44)
    .fromTo(moldura,
      // começa deitada no plano da folha sobre a mesa e "levanta" até ficar frontal
      { x: () => deltaBase.x, y: () => deltaBase.y, scale: 0.34, rotationX: 56, rotationY: -6, rotationZ: 9 },
      { x: 0, y: 0, scale: 1, rotationX: 0, rotationY: 0, rotationZ: 0, duration: 0.1, ease: 'power3.inOut' }, 0.44)
    .fromTo(moldura, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.022 }, 0.44)
    .to('.cam-escurece', { autoAlpha: 1, duration: 0.08 }, 0.45)
    .fromTo('.capitulo', { autoAlpha: 0, x: -30 }, { autoAlpha: 1, x: 0, duration: 0.06, ease: 'power2.out' }, 0.5);

  // 0.54–0.80 — cinco passos: câmera percorre os campos reais do formulário
  const t0 = 0.54, dt = 0.052;
  tl.fromTo(cam, { cx: doc.w / 2, cy: 450, z: 1 }, { cx: doc.w / 2, cy: 450, z: 1, duration: 0.001, onUpdate: renderCam }, 0.44);
  regioes.forEach((r, i) => {
    const t = t0 + i * dt;
    tl.to(cam, { cx: () => alvo(r).cx, cy: () => alvo(r).cy, z: () => alvo(r).z, duration: dt * 0.55, ease: 'power2.inOut', onUpdate: renderCam }, t);
    tl.fromTo(elsRealce[i], { autoAlpha: 0 }, { autoAlpha: 1, duration: dt * 0.25 }, t + dt * 0.3);
    tl.fromTo(passos[i], { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: dt * 0.3 }, t + dt * 0.05);
    if (i < regioes.length - 1) {
      tl.to(elsRealce[i], { autoAlpha: 0, duration: dt * 0.2 }, t + dt * 0.95);
      tl.to(passos[i], { autoAlpha: 0, y: -12, duration: dt * 0.2 }, t + dt * 0.95);
    }
  });
  // passo 5: a OS é gerada (tela real do resultado)
  tl.to('.tela-final', { autoAlpha: 1, duration: 0.03 }, t0 + 4 * dt + dt * 0.6)
    .to(elsRealce[4], { autoAlpha: 0, duration: 0.02 }, t0 + 4 * dt + dt * 0.6);

  // 0.80–0.88 — interface recua
  tl.to(moldura, { scale: 0.86, z: -200, autoAlpha: 0, duration: 0.07, ease: 'power2.in' }, 0.81)
    .to('.capitulo', { autoAlpha: 0, x: -20, duration: 0.05 }, 0.81);

  // 0.88–0.96 — a folha atravessa o quadro (varredura) e 0.96–1 colapsa num fio
  tl.set('.cam-folha-wipe', { autoAlpha: 1 }, 0.88)
    .fromTo('.cam-folha-wipe',
      { clipPath: 'polygon(100% 0%, 130% 0%, 115% 100%, 85% 100%)' },
      { clipPath: 'polygon(-30% 0%, 130% 0%, 115% 100%, -45% 100%)', duration: 0.07, ease: 'power2.inOut' }, 0.88)
    .to(['.cam-mesa', '.cam-escurece', '.cam-ui'], { autoAlpha: 0, duration: 0.01 }, 0.95)
    .to('.cam-folha-wipe', { clipPath: 'polygon(-30% 49.85%, 130% 49.85%, 115% 50.15%, -45% 50.15%)', duration: 0.03, ease: 'power3.in' }, 0.955)
    .set('.cam-fio', { autoAlpha: 1, scaleX: 1 }, 0.982)
    .set('.cam-folha-wipe', { autoAlpha: 0 }, 0.982)
    .to('.cam-fio', { scaleX: 0, autoAlpha: 0, duration: 0.018, ease: 'power2.in' }, 0.982)
    .set({}, {}, 1);

  const st = ScrollTrigger.create({
    trigger: jornada,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.5,
    animation: tl,
    invalidateOnRefresh: true,
  });
  ScrollTrigger.addEventListener('refreshInit', () => { medirMoldura(); posicionarBatidas(); });
  ScrollTrigger.addEventListener('refresh', () => renderCam());
  posicionarBatidas();
  renderCam();

  // Retoma a âncora da URL depois que a altura da jornada está definida
  if (location.hash) {
    const alvoHash = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (alvoHash) requestAnimationFrame(() => alvoHash.scrollIntoView({ block: 'start' }));
  }

  // Ganchos de teste (determinismo): progresso alvo → estado sem suavização
  (window as unknown as { __epa: unknown }).__epa = {
    progresso: () => st.progress,
    tempo: () => tl.time(),
    camadasFaltando: () => [...camadasFaltando],
    irPara: (p: number) => { const y = st.start + (st.end - st.start) * p; scrollTo(0, y); st.update(); tl.progress(p); return y; },
  };
}
