# Como continuar em outra máquina

```bash
git clone https://github.com/gustavobarcelos18/grafica2.0.git
cd grafica2.0
git switch feat/landing-epa-pr
cd landing
npm ci
npx playwright install chromium
npm run build && npm run preview   # http://127.0.0.1:4173/
npx playwright test                # rode o build antes se houver um preview aberto
```

## Onde parou (10/12/2026)

- Gates 1 a 3 (hero, papel, atendimento): visual aprovado.
- Capítulos 03 a 10: implementados, aguardando avaliação. Trilha de capítulos no desktop (seção 12 do documento). 50 testes passando.
- Detalhes, decisões e limitações: [docs/GATES-1-3.md](docs/GATES-1-3.md).
- Plano original: `docs/blueprint/` (comece por `MASTER_PROMPT.md`).

## Lembretes

- **O visual e as seções do ERP serão redesenhados.** As telas da landing são provisórias (seções 8 e 9 do documento acima).
- Pendentes: destino do CTA comercial e hospedagem. Não inventar.
- Capturas do ERP somente em sandbox isolada (`127.0.0.1:4310`) com dados fictícios, nunca na instância real (porta 3300).
- Nada pago sem autorização. Runway apenas para imagens, enviando só a referência do hero e os prompts.
- As capturas atuais foram feitas sobre alterações do ERP que ainda não estão neste repositório. Rodar a landing não depende delas; recapturar, sim.
