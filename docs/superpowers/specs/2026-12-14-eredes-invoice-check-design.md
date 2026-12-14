# Consumos da E-Redes, a seguir: conferir as faturas e avisar dos horários de 2027

Aprovado a 2026-12-14. Continua `docs/eredes-xlsx.md` (perfil por dia, já importado na página do contrato de luz) e `docs/time-cycles.md` (mapas vigente e de 2027).

## Porquê

1. **Conferir os kWh.** Uma fatura com leitura estimada pode cobrar bem mais do que se gastou; com o ficheiro da E-Redes a app sabe o consumo real do mesmo período e pode dizê-lo, com os números para reclamar.
2. **Vazio de 2027.** Entre julho e dezembro de 2027 a E-Redes reprograma os contadores bi e tri-horários: o vazio diário passa de 22:00–08:00 para 22:30–08:30 (e a ponta muda). Quem tem as máquinas programadas para as 22:00 passa a pagar essa meia hora em fora de vazio sem dar por isso.

## Objetivos

- Alerta no Início quando uma fatura **estimada** cobra mais kWh do que a E-Redes registou no mesmo período, com ligação à carta de reclamação de leitura estimada já aberta e preenchida com os números.
- Tabela na secção da E-Redes do contrato com cada fatura coberta: kWh faturados, kWh da E-Redes, diferença.
- Aviso dos horários de 2027 para contratos bi e tri-horários: sempre na secção da E-Redes; no Início entre 2027-06-01 e 2027-12-31.

## Não-objetivos

- Verificar acertos (abordagem B, acumulado desde a última leitura real): fica de fora.
- Alerta quando a fatura cobra **menos** do que a E-Redes (só nota na tabela: "vem aí um acerto de cerca de X kWh").
- Saber a data da reprogramação de cada casa (a E-Redes informa cada cliente; não há fonte).
- Citar leis ou prazos na carta (regra das cartas sem leis).

## Anti-objetivos

- Falsos alertas em faturas com leitura real que trazem acertos de meses anteriores.
- Avisar quem tem tarifa simples (a mudança não lhe altera o preço).
- Qualquer ligação nova para fora do dispositivo: tudo é calculado localmente sobre o perfil já guardado.

## Abordagens

- **A. Fatura a fatura, só nas estimadas (escolhida).** Simples, quase sem falsos alertas, apanha o caso que interessa (estimativa alta).
- **B. Acumulado desde a última leitura real.** Apanharia também acertos mal feitos, mas depende de não faltar nenhuma fatura e é mais difícil de explicar. Rejeitada.

## Desenho

### Comparação (`src/domain/eredes-check.ts`, puro)

Para cada fatura de luz do contrato com `periodStart` e `periodEnd`, com o perfil do mesmo CPE (`sameSupplyPoint`):

- **Cobertura:** todos os dias de `periodStart` a `periodEnd` (inclusive) existem no perfil; senão a fatura não entra.
- **kWh da E-Redes:** soma de `day.wh` nesses dias ÷ 1000; também a parte estimada pela E-Redes (`estimatedWh`).
- **kWh faturados:** soma das leituras da fatura em kWh (`Reading`); sem leituras, soma das linhas `energy` em kWh (só para a tabela).
- **Estimada:** pelo menos uma leitura da fatura com `readingType === 'estimated'`. Sem leituras, desconhecida (não dá alerta).
- **Excesso:** faturados − E-Redes.

Resultado por fatura: `{ invoiceId, issueDate, periodStart, periodEnd, billedKwh, eredesKwh, differenceKwh, estimated, overbilled }`.

`overbilled` quando: fatura estimada; E-Redes estimou ≤ 5 % do período; excesso ≥ 20 kWh **e** ≥ 10 % dos kWh da E-Redes. *(Margens: decisão do construtor, ajustáveis em constantes.)*

### Alerta `eredes_mismatch`

- Novo `Alert.kind`, `severity: 'warning'`, chave `${contractId}:eredes_mismatch:${invoiceId}`.
- Só faturas emitidas nos últimos 60 dias (`OLD_CHARGES_RECENT_DAYS`), enquanto ainda pode valer a pena reclamar; uma por fatura.
- `AlertInput` ganha `consumptionProfiles?`; `refreshAlerts` passa-os.
- `data`: `invoiceId`, `issueDate`, `billedKwh`, `eredesKwh` (arredondados a kWh inteiros).
- Mensagem (pt-PT, em `t.alerts.messages`): "Luz: a fatura de 12-11-2026 cobrou 412 kWh com leitura estimada, mas a E-Redes registou 298 kWh no mesmo período. Podes reclamar."
- Ligação: `/app/contratos/<id>?carta=estimated_reading&fatura=<invoiceId>`.

### Carta

- `LettersSection` lê `carta` (e `fatura`) do endereço: abre essa carta e desliza até ela.
- A carta de leitura estimada ganha um parágrafo quando há dados da E-Redes para a fatura: "A fatura de dd-mm-aaaa, do período de … a …, cobrou X kWh com base numa leitura estimada. Segundo os consumos registados pelo contador e disponibilizados pela E-Redes, o consumo real nesse período foi de Y kWh." Os dados vêm do alerta mais recente desse tipo (como já acontece com `estimated_readings`) ou, com `fatura=`, dessa fatura.

### Tabela na secção da E-Redes

- Abaixo do resumo do perfil: período, kWh faturados, kWh da E-Redes, diferença; faturas mais recentes primeiro.
- Marca "estimada" nas faturas estimadas; nota "vem aí um acerto de cerca de X kWh" quando a fatura estimada cobra menos (mesmas margens).
- Sem faturas cobertas: não aparece.

### Aviso dos horários de 2027

- Só contratos de luz ativos com `electricity.cycle` `bi` ou `tri`.
- Texto conforme `cycleType` (sem valor, o diário):
  - diário: "No 2.º semestre de 2027 a E-Redes vai mudar os horários do teu contador: o vazio passa a ser das 22:30 às 08:30. Se programas máquinas para as 22:00, muda-as para depois das 22:30." Tri-horária acrescenta "a ponta passa a ser das 17:30 às 21:30".
  - semanal: "nos dias úteis o vazio passa a ser das 00:30 às 07:30; ao sábado deixa de haver vazio a partir das 17:00". Tri-horária acrescenta "nos dias úteis a ponta passa a ser das 17:00 às 22:00 no inverno e das 19:30 às 22:30 no verão".
- Com perfil: "Com o teu consumo do último ano, cerca de N kWh por ano deixariam de ser vazio" (diferença do vazio entre `pre-2027` e `2027` no ciclo do contrato, pelo `profileUsage`; só se N > 0).
- **Secção da E-Redes:** sempre (para bi/tri). Sem ficheiro importado, o aviso aparece na mesma secção, sem o N.
- **Início:** alerta `periods_2027`, `info`, chave `${contractId}:periods_2027`, entre 2027-06-01 e 2027-12-31; dispensável como os outros. Ligação para o contrato.

### Outros

- Textos em `src/i18n/pt-PT.ts`.
- Sem mudança ao esquema Dexie (os alertas guardam `kind` como texto; o perfil já existe).
- Perfil partilhado (familiar): os alertas calculam-se no dispositivo; a tabela e o aviso aparecem, a carta segue as regras de só consulta existentes.
- Documentação: `docs/eredes-xlsx.md` (secção "Na app"), `planning/PLAN.md` (caixa e decisão na §16).

## Testes

- `eredes-check.test.ts`: cobertura parcial, sem leituras, real vs estimada, margens nos limites, perfil de outro CPE, faturas com acerto (reais) sem alerta, cobrança a menos.
- `alerts.test.ts`: `eredes_mismatch` (janela dos 60 dias, chave por fatura) e `periods_2027` (datas, simples excluída, bi/tri incluídas).
- `letters.test.ts`: parágrafo da E-Redes na carta.

## Deixado ao construtor

Nomes internos, a ordem exata da tabela, o deslize até à carta.
