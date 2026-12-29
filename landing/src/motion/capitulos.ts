// Capítulos 04 a 08: motor único, sem coordenadas medidas nas telas.
// Cada passo (li) tem uma figura correspondente. Para trocar as telas depois do redesenho do ERP,
// basta substituir os arquivos em public/media/ui/ e revisar as legendas no index.html.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

type Gancho = { progresso(): number; irPara(p: number): number };

const el = (classe: string, pai: Element) => {
  const d = document.createElement('div');
  d.className = classe;
  pai.appendChild(d);
  return d;
};

export function iniciarCapitulos() {
  const ganchos: Record<string, Gancho> = {};

  document.querySelectorAll<HTMLElement>('.jornada-s').forEach((jornada, indice) => {
    const secao = jornada.querySelector<HTMLElement>('.capitulo')!;
    const id = secao.id;
    const passos = Array.from(secao.querySelectorAll<HTMLElement>('.passos li'));
    const fontes = Array.from(secao.querySelectorAll<HTMLImageElement>('.s-figuras img'));
    const palco = jornada.querySelector('.palco')!;

    // Cena (decorativa): fundo + moldura com as mesmas telas do conteúdo
    const camadas = document.createElement('div');
    camadas.className = 'camadas';
    camadas.setAttribute('aria-hidden', 'true');
    palco.prepend(camadas);
    const base = el('cam k-base', camadas);
    const mesa = el('cam k-mesa', camadas);
    const fundo = new Image();
    fundo.loading = 'lazy';
    fundo.alt = '';
    fundo.src = jornada.dataset.fundo!;
    mesa.appendChild(fundo);
    const escurece = el('cam cam-escurece', camadas);
    const ui = el('cam cam-ui k-ui', camadas);
    const moldura = el('moldura', ui);
    moldura.innerHTML = '<div class="moldura-topo"><span class="etiqueta">Tela do sistema · dados fictícios</span><span class="etiqueta etiqueta-os"></span></div>';
    moldura.querySelector('.etiqueta-os')!.textContent = jornada.dataset.rotulo!;
    const janela = el('janela', moldura);
    const quadros = fontes.map((f) => {
      const img = new Image();
      img.className = 's-quadro';
      img.loading = 'lazy';
      img.alt = '';
      img.width = f.width;
      img.height = f.height;
      img.src = f.getAttribute('src')!;
      janela.appendChild(img);
      return img;
    });

    // Âncora do capítulo aponta para o ponto em que a tela já está frontal
    secao.id = `${id}-conteudo`;
    const batida = jornada.querySelector<HTMLElement>('.batida')!;
    batida.id = id;
    const posicionar = () => { batida.style.top = `${0.2 * (jornada.offsetHeight - innerHeight)}px`; };

    const lado = indice % 2 ? 1 : -1;
    const tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
    tl.fromTo(base, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, 0)
      .fromTo(mesa, { autoAlpha: 0, scale: 1.14 }, { autoAlpha: 1, scale: 1.02, duration: 0.09, ease: 'power2.out' }, 0.01)
      .to(mesa, { scale: 1.1, duration: 0.84 }, 0.1)
      .fromTo(escurece, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.04)
      .fromTo(ui, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, 0.04)
      .fromTo(moldura,
        { y: () => innerHeight * 0.28, scale: 0.45, rotationX: 52, rotationZ: 7 * lado },
        { y: 0, scale: 1, rotationX: 0, rotationZ: 0, duration: 0.09, ease: 'power3.inOut' }, 0.04)
      .fromTo(secao, { autoAlpha: 0, x: -30 }, { autoAlpha: 1, x: 0, duration: 0.05, ease: 'power2.out' }, 0.09);

    const t0 = 0.13, dt = (0.9 - t0) / passos.length;
    passos.forEach((li, i) => {
      const t = t0 + i * dt, q = quadros[i];
      tl.fromTo(li, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: dt * 0.2 }, t);
      if (i < passos.length - 1) tl.to(li, { autoAlpha: 0, y: -12, duration: dt * 0.15 }, t + dt * 0.85);
      if (i === 0) tl.set(q, { opacity: 1 }, 0);
      else tl.fromTo(q, { opacity: 0 }, { opacity: 1, duration: dt * 0.2, immediateRender: false }, t);
      // Telas mais altas que a janela rolam durante o próprio passo
      tl.fromTo(q, { y: 0 }, { y: () => Math.min(0, janela.clientHeight - q.offsetHeight), duration: dt * 0.55, ease: 'power1.inOut' }, t + dt * 0.3);
    });

    tl.to(moldura, { scale: 0.86, autoAlpha: 0, duration: 0.06, ease: 'power2.in' }, 0.92)
      .to(secao, { autoAlpha: 0, x: -20, duration: 0.05 }, 0.92)
      .to([mesa, escurece], { autoAlpha: 0, duration: 0.04 }, 0.95)
      .set({}, {}, 1);

    const st = ScrollTrigger.create({
      trigger: jornada, start: 'top top', end: 'bottom bottom',
      scrub: 0.2, animation: tl, invalidateOnRefresh: true,
    });
    ScrollTrigger.addEventListener('refreshInit', posicionar);
    posicionar();
    if (location.hash === `#${id}`) requestAnimationFrame(() => batida.scrollIntoView({ block: 'start' }));

    ganchos[id] = {
      progresso: () => st.progress,
      irPara: (p: number) => { const y = st.start + (st.end - st.start) * p; scrollTo(0, y); st.update(); tl.progress(p); return y; },
    };
  });

  (window as unknown as { __epaCap: Record<string, Gancho> }).__epaCap = ganchos;
}
