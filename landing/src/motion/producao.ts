// Capítulo 03 — Produção: a OS percorre as cinco etapas reais do Kanban.
// Cada estado é uma captura real; só o cartão "arrastado" se move entre elas.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Posição do cartão da OS em cada etapa, medida nas capturas U02 (px CSS de 1440×900)
const CARTAO = { w: 199, h: 154 };
const POSICOES = [
  { x: 125.5, y: 321 },
  { x: 372, y: 321 },
  { x: 618, y: 500 },
  { x: 864.5, y: 321 },
  { x: 1111, y: 500 },
];

export function iniciarProducao() {
  const jornada = document.getElementById('jornada-producao');
  if (!jornada) return;
  const q = <T extends Element = HTMLElement>(s: string) => jornada.querySelector(s) as T;
  const qa = <T extends Element = HTMLElement>(s: string) => Array.from(jornada.querySelectorAll(s)) as T[];

  // Âncora "#producao" cai no ponto da narrativa em que o quadro já está frontal
  const secao = q('#producao');
  secao.id = 'producao-conteudo';
  const batida = q('.batida');
  batida.id = 'producao';
  const posicionar = () => { batida.style.top = `${Number(batida.dataset.p) * (jornada.offsetHeight - innerHeight)}px`; };

  const janela = q('.k-janela'), tela = q('.k-tela');
  const cam = { cx: 720, z: 1 };
  const renderCam = () => {
    const Ww = janela.clientWidth, S = (Ww / 1440) * cam.z;
    const tx = gsap.utils.clamp(Ww - 1440 * S, 0, Ww / 2 - cam.cx * S);
    const ty = (janela.clientHeight - 900 * S) / 2;
    tela.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${S})`;
  };

  const quadros = qa('.k-quadro'), passos = qa('.k-passos li');
  const cartao = q('.k-cartao'), busca = q('.k-busca'), realce = q('.k-realce');
  const moldura = q('.k-moldura'), impressa = q('.k-impressa');
  const tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });

  // Entrada: o fio que encerrou o capítulo anterior reabre a cena sobre a mesa
  tl.fromTo(q('.k-base'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, 0)
    .fromTo(q('.k-fio'), { autoAlpha: 0, scaleX: 0 }, { autoAlpha: 1, scaleX: 1, duration: 0.03 }, 0.005)
    .fromTo(q('.k-mesa'), { autoAlpha: 0, clipPath: 'inset(49.8% 0% 49.8% 0%)', scale: 1.12 },
      { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 0.07, ease: 'power2.inOut' }, 0.035)
    .to(q('.k-fio'), { autoAlpha: 0, duration: 0.02 }, 0.045)
    .fromTo(q('.k-escurece'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.07)
    .fromTo(q('.k-ui'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, 0.08)
    .fromTo(moldura,
      { y: () => innerHeight * 0.28, scale: 0.45, rotationX: 52, rotationZ: -7 },
      { y: 0, scale: 1, rotationX: 0, rotationZ: 0, duration: 0.09, ease: 'power3.inOut' }, 0.08)
    .fromTo(secao, { autoAlpha: 0, x: -30 }, { autoAlpha: 1, x: 0, duration: 0.05, ease: 'power2.out' }, 0.12)
    .fromTo(cam, { cx: 720, z: 1 }, { cx: 720, z: 1, duration: 0.001, onUpdate: renderCam }, 0.08);

  // Sete passos de leitura
  const t0 = 0.16, dt = 0.1;
  passos.forEach((li, i) => {
    const t = t0 + i * dt;
    tl.fromTo(li, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: dt * 0.2 }, t);
    if (i < passos.length - 1) tl.to(li, { autoAlpha: 0, y: -12, duration: dt * 0.15 }, t + dt * 0.85);
  });

  // Passo 2: busca pela OS (tela real filtrada)
  const tb = t0 + dt;
  tl.to(cam, { cx: 720, z: 1, duration: dt * 0.35, ease: 'power2.inOut', onUpdate: renderCam }, tb)
    .fromTo(busca, { autoAlpha: 0 }, { autoAlpha: 1, duration: dt * 0.15 }, tb + dt * 0.3)
    .fromTo(realce, { autoAlpha: 0 }, { autoAlpha: 1, duration: dt * 0.15 }, tb + dt * 0.3)
    .to([busca, realce], { autoAlpha: 0, duration: dt * 0.15 }, tb + dt * 0.8);

  // Passos 3 a 6: arrastar o cartão para a etapa seguinte
  for (let e = 1; e < POSICOES.length; e++) {
    const t = t0 + (e + 1) * dt;
    const de = POSICOES[e - 1], para = POSICOES[e];
    const centro = (de.x + para.x + CARTAO.w) / 2;
    tl.to(cam, { cx: centro, z: 1.18, duration: dt * 0.3, ease: 'power2.inOut', onUpdate: renderCam }, t)
      .fromTo(cartao, { x: de.x, y: de.y, autoAlpha: 0, scale: 1, rotation: 0 },
        { x: de.x, y: de.y, autoAlpha: 1, scale: 1.06, rotation: 2.5, duration: dt * 0.1, immediateRender: false }, t + dt * 0.2)
      .to(cartao, { x: para.x, y: para.y, duration: dt * 0.4, ease: 'power2.inOut' }, t + dt * 0.3)
      .to(quadros[e], { autoAlpha: 1, duration: dt * 0.1 }, t + dt * 0.7)
      .to(cartao, { autoAlpha: 0, scale: 1, rotation: 0, duration: dt * 0.1 }, t + dt * 0.72);
  }

  // Passo 7: a OS impressa sobe como uma folha na frente do quadro
  const tp = t0 + 6 * dt;
  tl.to(cam, { cx: 720, z: 1, duration: dt * 0.35, ease: 'power2.inOut', onUpdate: renderCam }, tp)
    .fromTo(impressa, { autoAlpha: 0, yPercent: 35, rotation: -4 },
      { autoAlpha: 1, yPercent: 0, rotation: 0, duration: dt * 0.45, ease: 'power3.out' }, tp + dt * 0.1);

  // Saída
  tl.to(moldura, { scale: 0.86, autoAlpha: 0, duration: 0.06, ease: 'power2.in' }, 0.91)
    .to(secao, { autoAlpha: 0, x: -20, duration: 0.05 }, 0.91)
    .to([q('.k-mesa'), q('.k-escurece')], { autoAlpha: 0, duration: 0.04 }, 0.95)
    .set({}, {}, 1);

  const st = ScrollTrigger.create({
    trigger: jornada, start: 'top top', end: 'bottom bottom',
    scrub: 0.2, animation: tl, invalidateOnRefresh: true,
  });
  ScrollTrigger.addEventListener('refreshInit', posicionar);
  ScrollTrigger.addEventListener('refresh', renderCam);
  posicionar();
  renderCam();

  if (location.hash === '#producao') requestAnimationFrame(() => batida.scrollIntoView({ block: 'start' }));

  // Gancho de teste (determinismo)
  (window as unknown as { __epaProducao: unknown }).__epaProducao = {
    progresso: () => st.progress,
    irPara: (p: number) => { const y = st.start + (st.end - st.start) * p; scrollTo(0, y); st.update(); tl.progress(p); return y; },
  };
}
