// Trilha de capítulos (só desktop, via CSS): salto direto e indicação de onde o leitor está.
// Os links são HTML comum; sem JS continuam funcionando, apenas sem o destaque do capítulo atual.
export function iniciarTrilha(cine: boolean) {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.trilha a'));

  // Onde cada capítulo começa, em coordenadas do documento
  const inicio = (id: string) => {
    const alvo = document.getElementById(id)!;
    const jornada = alvo.closest<HTMLElement>('.jornada');
    const topo = (el: Element) => el.getBoundingClientRect().top + scrollY;
    // No modo cinematográfico, o atendimento divide a primeira jornada com o hero
    if (cine && id === 'atendimento') return topo(jornada!) + 0.44 * (jornada!.offsetHeight - innerHeight);
    return topo(cine && jornada && id !== 'inicio' ? jornada : alvo) - innerHeight / 2;
  };

  let atual: HTMLAnchorElement | undefined;
  let pedido = 0;
  const atualizar = () => {
    pedido = 0;
    let novo = links[0];
    for (const a of links) if (inicio(a.hash.slice(1)) <= scrollY) novo = a;
    if (novo === atual) return;
    atual?.removeAttribute('aria-current');
    novo.setAttribute('aria-current', 'true');
    atual = novo;
  };
  const agendar = () => { pedido ||= requestAnimationFrame(atualizar); };
  addEventListener('scroll', agendar, { passive: true });
  addEventListener('resize', agendar);
  addEventListener('load', agendar);
  agendar();
}
