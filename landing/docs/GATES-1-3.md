# Landing EPA — documentação de trabalho (Gates 1 a 3)

Status: **protótipo em avaliação**. Implementação parada ao fim do Gate 3, como combinado. Nada foi commitado nem publicado.
Branch `feat/landing-epa`, worktree `grafica2.0-landing/` (o repositório principal e as alterações não commitadas em `main` não foram tocados).

## 1. Correções factuais aplicadas ao blueprint

| Tema | Blueprint | Verificado no sistema (Gate 1) | Aplicação na landing |
|---|---|---|---|
| Número da OS | "#0142" | Formato `OS-AAAA-NNNN`, sequencial por ano | Narrativa usa `OS-2026-0006`, a OS real gerada na captura |
| Etapas do Kanban | nomes genéricos | Aguardando Pré-Impressão · Em Impressão / Produção · Acabamento & Corte · Controle de Qualidade · Pronto para Retirada | Nomes reais em "Produção". A troca de etapa é por arrastar e soltar |
| PDF | "gera PDF" | `window.print()` ("Imprimir / PDF") | "impressão ou PDF pelo navegador" |
| Histórico | filtros por turno, operador e material | Só filtra por **período** (7 dias, 30 dias, tudo, De/Até). Turno, operador e material são colunas | "Consulta por período" |
| Correção de lançamento | tela de Lançamento | Botão "Corrigir Lançamento" no Histórico (o `excluirLancamento` da tela de Lançamento não está ligado a nenhum botão) | Citada em "Histórico" |
| Notificação ao cliente | "avisa o cliente" | O toast diz "enviada ao cliente", mas o sistema só grava a notificação no banco | **Não mencionada** |
| Offline | "funciona offline" | O frontend depende de CDNs (Tailwind, Chart.js, SheetJS e fontes) | Sem alegação de offline |
| Painel | "gargalos" | Indicadores: produção, pedidos, faturamento, ticket médio, prazos | A palavra "gargalos" foi removida |

Outras verificações registradas no `evidence/erp/capture-log.json`:
- turno automático (20h → 2º turno);
- incrementos de 10, 50, 100 e 500;
- Enter registra o lançamento (HTTP 201) e o bipe dispara um oscilador;
- exportação para Excel e JSON;
- backup automático 10 s após iniciar e depois a cada hora, um por dia;
- restauração por API (HTTP 200) com cópia `PRE_RESTAURACAO`.

## 2. Isolamento e segurança (Gate 1)

- **Cópia descartável:** cópia só do código (`public/`, `server/`, `package*.json`, `node_modules`) no scratchpad da sessão. **Não foram copiados** `data/`, `backups/`, uploads nem credenciais.
- **Endereço:** a sandbox rodou em `127.0.0.1:4310`. Um preload (`loopback.cjs`) força o `listen` em loopback, porque o `listen` do ERP não define host. O cabeçalho `X-Grafica-Instance: SANDBOX` foi verificado antes de cada captura.
- **Instância real:** a porta 3300 (PID 17980) não foi acessada nem interrompida. O script de parada se recusa a agir se o PID coincidir com o da porta 3300.
- **Dados fictícios:** clientes "… Exemplo", telefones `(00) 90000-000N`, e-mails `@*.example`, operadores "… Demo". Senhas aleatórias ficaram fora do repositório. Arte V01 de autoria própria (`scripts/gen-art.mjs`).
- **Rede da captura:** lista de permissão (sandbox e CDNs do próprio ERP). Resultado: 0 requisições bloqueadas e nenhuma saída para outros hosts.
- **Rede da landing:** testada. Só a própria origem, sem chamadas ao ERP (3300/4310) e sem terceiros. As fontes estão empacotadas (OFL).

## 3. Decisões de implementação

- **Movimento 2.5D (prova de conceito, não aprovação de qualidade):** palco `position: sticky` com GSAP ScrollTrigger em `scrub`. A rolagem continua nativa e reversível, sem pin-spacer e sem sequestro de rolagem.
- **Camadas do hero:**
  - fundo, rolos e papel recortados por segmentação (sam3), com escalas diferentes para criar paralaxe de profundidade;
  - brilho especular que corre pelos cilindros via `mask-image` com a máscara dos rolos;
  - deformação do papel com `feDisplacementMap` animado;
  - luz que se desloca até o nip.
- **Papel → mesa:** o macro M01 entra por **oclusão**, um recorte em quadrilátero que cresce a partir da saída dos rolos, e não por dissolve. Depois vem o *match cut*: o recorte encolhe até o quadrilátero da folha na mesa (M02).
- **Etiqueta da OS:** camada de texto separada da arte, sem ser impressa no folheto.
- **Interface:** a tela real começa deitada no plano da folha (`rotateX 56°`, `rotateZ 9°`, escala 0,34) e se levanta até ficar frontal. Uma câmera virtual faz pan e zoom sobre a captura de página inteira, guiada pelas **coordenadas reais dos campos** (`U01-f-boxes.json`). São cinco passos, com destaques e legendas, e o passo 5 troca para a tela real "OS gerada".
- **Saída:** a interface recua, uma folha varre o quadro e colapsa num fio que leva ao conteúdo seguinte.
- **Âncoras:** em modo cinematográfico, `#atendimento` aponta para um marcador em 60% da jornada. Os links do menu e `/#atendimento` caem no capítulo certo.
- **Fallbacks:**
  - sem JS, em telas menores que 1024×600 ou com movimento reduzido, a página vira estática, sem palco fixo, com a captura em `<img>` e todo o texto;
  - o botão "Reduzir movimento" persiste a escolha na sessão;
  - uma camada que falha ao carregar é ocultada e a cena continua.

## 4. Manifesto de assets

| Arquivo | Origem | Tarefa Runway | Créditos |
|---|---|---|---|
| `assets-src/H01-hero-clean-4k.jpg` → `public/media/hero/h01-*` | Runway (nano-banana-3, 4K), a partir de `HERO_APROVADO.png` | 363c1357-31b0-4fde-bb4b-8d9f565e57a4 | 12 |
| `assets-src/H02-hero-mobile-2k.jpg` → `h02-*` | Runway, reenquadramento 9:16 | 1307d099-8a9c-4c24-9649-b65dd356e1a0 | 6 |
| `assets-src/M01-paper-macro-2k.jpg` → `scenes/m01-*` | Runway, macro do papel | eeedb144-2655-437e-b8ca-ded9259b52e8 | 6 |
| `assets-src/M02-worktable-2k.jpg` → `scenes/m02-*` | Runway, folha sobre a mesa | 42698bd5-7669-4efb-b075-656d3d8e3da0 | 6 |
| `assets-src/L-paper.png` → `layers/paper-2560.webp` | Runway, segmentação sam3 do H01 (3840 px) | 7d8219a6-1b18-43bf-acc9-74abb5af7ea9 | 1 |
| `assets-src/L-rollers.png` → `layers/rollers-2560.webp` | Runway, segmentação sam3 do H01 (3840 px) | 842fd7f6-97f2-42d3-8ec4-bf116bd3373b | 1 |
| (falharam, entrada acima de 4096 px) | sam3 | 2c0b5051-…, 84df59d5-… | 1 + 1 |
| `public/media/ui/*` | Capturas reais do ERP isolado, com dados fictícios | — | — |
| `public/media/art/v01-folheto-a5.svg` | Autoria própria, gerada por script | — | — |
| Fontes Barlow Condensed, Inter, IBM Plex Mono | @fontsource (SIL OFL 1.1) | — | — |

Total estimado: **cerca de 34 créditos**. A estimativa apresentada antes era de cerca de 32, com reserva de até 20. Não houve upgrade nem contratação. Só arquivos autorizados foram enviados ao Runway: `HERO_APROVADO.png`, os prompts e os derivados gerados.

## 5. Desvios e limitações conhecidos

1. **2.5D a partir de stills.** O "dolly" é um zoom com paralaxe entre três camadas, e na fase de aproximação aparece um leve fantasma do rolo e do papel do fundo por baixo das camadas recortadas. A máscara dos rolos pegou bem o cilindro principal, mas tem fragmentos irregulares nos rolos menores. Para um dolly com parallax real e rolos girando, a alternativa gratuita é Blender: modelagem simples dos cilindros e da folha, com a projeção do H01 como textura, renderizada em sequência de imagens. Isso não foi feito sem aprovação.
2. **Recorte do macro.** Nos primeiros quadros, o quadrilátero que cresce ainda pode ser lido como um "adesivo" sobre o papel (ver `frames/p0_26.png`).
3. **Botão nativo em inglês.** O botão de arquivo do ERP aparece como "Choose File" na captura (é o controle nativo do Chromium). Isso é visível no passo 3.
4. **Menu de Configurações.** Foi acessado via DOM: o `<dialog>` existe só nas alterações não commitadas e não tem script. As capturas U07 estão marcadas com `acesso: DOM`.
5. **Defeitos do ERP registrados e não corrigidos** (fora do escopo):
   - o backup manual e o `PRE_RESTAURACAO` podem sobrescrever um ao outro (nomes com resolução de segundos);
   - a restauração copia o arquivo por cima do SQLite aberto;
   - o modal "Corrigir Lançamento" tem nomes do seed fixos no HTML;
   - o `listen` escuta em todas as interfaces, então o ERP real fica exposto na rede local;
   - Usuários, Auditoria e Backups não são alcançáveis pela UI no estado atual.
6. **Itens indefinidos.** O destino do CTA comercial e a hospedagem continuam em aberto. Os CTAs atuais só navegam dentro da página.

## 6. Como reproduzir

```bash
cd landing
npm ci
npm run build && npm run preview         # http://127.0.0.1:4173/
npx playwright test                      # 16 testes (Gates 2 e 3)
node scripts/frames.mjs                  # frames determinísticos → evidence/landing/frames
node scripts/record.mjs                  # vídeo com rolagem real → evidence/landing/video
```

Para a captura do ERP (Gate 1), use `ERP_SANDBOX_URL=http://127.0.0.1:4310 SANDBOX_CREDS=… node scripts/capture-erp.mjs` com uma sandbox isolada. O script se recusa a rodar em hosts que não sejam `127.0.0.1`, na porta 3300 ou sem o cabeçalho `SANDBOX`.

## 7. Capítulo 03 — Produção (em avaliação)

- Gates 1–3 aprovados visualmente pela responsável; este capítulo ainda não.
- Cena própria (`#jornada-producao`, `src/motion/producao.ts`), com linha do tempo independente: a jornada aprovada não mudou de ritmo.
- Sete passos: quadro, busca pela OS, quatro mudanças de etapa e impressão da OS.
- As telas são capturas reais U02 do Gate 1. O cartão em movimento é um recorte da captura, que ilustra o arrastar e soltar.
- Sem assets novos no Runway. O fundo reaproveita o M02.
- `npx playwright test`: 19 testes passando.

## 8. LEMBRETE — as telas do sistema vão mudar

O visual e as seções do ERP serão redesenhados. Todas as capturas usadas na landing são **provisórias**.

Depois do redesenho:
- [ ] Recapturar em sandbox isolada, com dados fictícios (`scripts/capture-erp.mjs`, ajustando os seletores).
- [ ] Gerar de novo `public/media/ui/` (`scripts/process-media.mjs`, incluindo o recorte do cartão).
- [ ] Atualizar `src/data/u01-boxes.json` e as posições do cartão em `src/motion/producao.ts`.
- [ ] Revisar textos, nomes de seções e etapas e a lista de recursos em `index.html`.
- [ ] Rodar os testes e conferir os frames visualmente.

## 9. Capítulos 04 a 10 (em avaliação, com telas provisórias)

- 04 a 08 usam o motor genérico `src/motion/capitulos.ts`: um passo (`li`) por figura, sem coordenadas medidas. Para trocar uma tela, substitua o arquivo em `public/media/ui/` e revise a legenda no `index.html`. O item da seção 8 sobre `u01-boxes.json` e posições do cartão vale só para os capítulos 02 e 03.
- 09 (diferenciais) e 10 (demonstração) são seções sem palco fixo. O CTA é "Rever funcionalidades", porque ainda não há destino comercial definido.
- O log de auditoria e a lista de backups estão vazios nas capturas; recapturar com conteúdo depois do redesenho.
- O modal de correção mostra um nome fixo do HTML do ERP (limitação registrada na seção 5).
- `npx playwright test`: 25 testes passando. Rode `npm run build` antes se houver um preview aberto, porque o Playwright o reaproveita.

## 10. Revisão de qualidade (fase 6)

`tests/qualidade.spec.ts` cobre parte dos critérios do blueprint:

| Critério | Verificado | Não verificado |
|---|---|---|
| V13 acessibilidade | axe (WCAG 2.1 A/AA) sem violações nos modos estático, mobile e na carga inicial cinematográfica | Leitor de tela; contraste nos estados intermediários da animação |
| V15 telas | 390, 768, 844×390, 1024×600, 1920 e equivalente a zoom 200%, sem overflow nem imagem quebrada; tela do sistema centralizada em seis resoluções | Aparelho real com toque |
| V16 falhas | Mídia bloqueada e imagens lentas: título, CTA e texto permanecem | Rede lenta de ponta a ponta (JS e fontes) |
| V17 peso | Carga inicial (registro em `evidence/landing/qualidade/peso-*.json`): cerca de 1,9 MB no desktop e 1,0 MB no mobile; capítulos 05–07 só carregam ao rolar | Lighthouse e trace de quadros |

Corrigido nesta revisão:
- A tela do sistema saía do centro e era cortada em janelas como 1536×730 e 1024×600 (a animação sobrescrevia o `translate` do CSS).
- O hero e o capítulo 10 tinham o mesmo nome de região para leitores de tela.

## 11. Desempenho da rolagem e hero centralizado

Substitui, onde divergir, as seções 3, 4 e 5.

- **Camadas recortadas removidas:** o zoom do hero usa só a imagem de fundo. Saíram os rolos, o papel, o brilho e a deformação SVG, que travavam a rolagem rápida. Os originais continuam em `assets-src/`.
- **`scrub` de 0,5 para 0,2** nas três linhas do tempo.
- **Medição** (Chromium automatizado com GPU Intel UHD 770, 1920×1080, mediana de 5 rodadas, trecho hero → atendimento): 95% dos quadros em até 10 ms (antes 40), pior quadro 50 ms (antes 160), quadros acima de 25 ms 0,8% (antes 7,8%). Atraso após parar a rolagem: 0,2 s (antes 0,4).
- **Hero centralizado** a pedido da responsável, diferente de `HERO_APROVADO.png` (texto à esquerda). Há um escurecimento atrás do texto.

## 12. Trilha de capítulos (em avaliação)

- Marcadores à direita, só em telas a partir de 1024×600: salto direto para cada capítulo e destaque do atual. O nome aparece com o mouse ou o foco (`src/trilha.ts`).
- Corrigido: no modo cinematográfico, `#inicio` (inclusive o logo "EPA") não voltava ao topo, porque apontava para uma seção presa no palco.
- Teste de 320 px incluído em V15.
- `npx playwright test`: 50 testes passando.
