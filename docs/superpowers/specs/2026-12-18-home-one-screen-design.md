# Início numa só vista: faixa de avisos e cartões

Data: 2026-12-18 · Estado: aprovado · Desenhos: canvas "Faturómetro — Início numa só vista" (opção A)

## Porquê

Hoje o Início tem 2 225 px no PC (≈3 ecrãs). Cerca de 70 % da altura são os avisos, cada um com o seu botão "Dispensar". No primeiro ecrã do telemóvel só aparecem 3 avisos e nenhum número da casa. O utilizador quer ver de relance o que importa, em PC, tablet e telemóvel, sem fazer scroll.

## Objetivos

- Com os dados do exemplo, o primeiro ecrã a 1366×768 e a 390×844 mostra o estado dos avisos, o mês corrente, os últimos 12 meses por tipo e as faturas de cada mês.
- A cor da faixa diz o estado da casa num relance: vermelho, amarelo ou verde.
- Todos os avisos continuam acessíveis, a um clique, com as ações de hoje: abrir o sítio certo e dispensar.

## Fora do âmbito

- Mudar o que gera os avisos (`src/domain/alerts.ts`) ou o texto de cada um.
- Mudar as outras páginas.
- O aviso de "sem conta" e a faixa do exemplo ficam como estão.

## Não pode acontecer

- Um aviso que deixa de ser visível ou de se poder dispensar.
- Texto que se mexe sem o utilizador conseguir parar (WCAG 2.2.2), ou que se mexe quando o sistema pede menos movimento.
- Perder o detalhe de hoje: os períodos, as duas caixas "Incluir…", o gráfico por tipo e a tabela.

## Abordagens consideradas

- **A. Faixa de avisos no topo e cartões (escolhida).** É a que liberta mais espaço, e a cor dá o estado da casa num relance.
- **B. Painel de cartões com os avisos num cartão.** É mais simples e não tem movimento, mas no telemóvel os avisos ocupam mais espaço.
- **C. Valores no topo e separadores.** Cabe sempre num ecrã, mas esconde a informação atrás de separadores. Foi posta de parte.

O utilizador escolheu a A.

## Desenho

### 1. Nível de cada aviso

A nova função pura `alertLevel(alert, today)` fica em `src/domain/alert-level.ts` e devolve `'urgent' | 'attention' | 'info'`:

- **urgent**: tem um prazo nos próximos 7 dias, incluindo hoje e prazos já passados que continuam ativos.
  - O prazo vem de `data`: `dueDate` em `payment_due`; `start`/`end` em `meter_reading` (urgente se a janela começa em ≤7 dias e ainda não acabou); `endDate`/`daysLeft` em `loyalty_ending`; `date` em `renewal` e `premium_notice`.
  - `direct_debit_soon` fica sempre info, porque o débito é automático.
- **attention**: `severity === 'warning'` e não urgente.
- **info**: o resto.

Os avisos que não estão na tabela de alertas (cópia de segurança em falta ou atrasada, cópia automática com erro, e os dois do administrador) entram na faixa como **attention**, com as ações de hoje.

Os avisos são ordenados por nível, depois pelo prazo mais próximo, depois pelo mais recente.

A cor da faixa é a do nível mais alto:
- vermelho para urgent;
- amarelo para attention;
- verde quando só há info, ou nenhum aviso ("Está tudo em dia").

### 2. Faixa (`AlertsStrip`)

- Fica no topo do Início. No telemóvel fica colada (sticky) por baixo do cabeçalho.
- Mostra o ícone, a contagem do nível mais alto ("2 urgentes", "3 de atenção" ou "Está tudo em dia"), o texto do aviso atual numa linha (duas no telemóvel), "1 de 7", os botões anterior, pausa e seguinte, e o botão "Ver os 7 avisos".
- **Rotação**:
  - Roda só entre os avisos urgent e attention, a cada 6 s.
  - Para quando o rato está por cima, quando há foco dentro da faixa, ao tocar e com o botão de pausa.
  - Não roda com `prefers-reduced-motion: reduce`, nem quando há um só aviso.
  - A mudança automática não é anunciada (`aria-live="off"`). A mudança manual é anunciada (`polite`).
- **Toque**: no telemóvel a faixa inteira é um botão que abre a lista. As setas ficam só a partir da largura de tablet.
- **Cores**: tokens novos em `src/index.css`, com versão escura e contraste de pelo menos 4,5:1:
  - `--strip-urgent-bg` / `-fg`: vermelho `--danger` com branco;
  - `--strip-attention-bg` / `-fg`: âmbar escuro `#8a5200` com branco (o `--warning` atual com branco não passa o contraste);
  - `--strip-ok-bg` / `-fg`: `--accent-soft` com `--accent-deep`.

### 3. Lista de avisos (`AlertsPanel`)

- É um `<dialog>` nativo. No telemóvel é uma folha que sobe de baixo; a partir de tablet é um painel à direita. O foco fica preso lá dentro, fecha com Esc e devolve o foco à faixa.
- Os avisos aparecem em grupos: "Urgente: até 7 dias", "Atenção" e "Para saberes".
- Cada aviso é uma ligação para o mesmo destino de hoje (a lógica de `HomePage` passa para uma função `alertHref(alert)`) e tem um botão "×" com `aria-label` "Dispensar aviso" e alvo de pelo menos 44 px.
- No fim há o botão "Dispensar os informativos", que dispensa todos os info de uma vez.
- Os avisos de cópia de segurança mantêm o botão "Copiar agora".

### 4. Cartões

Ficam numa grelha que ocupa a altura que sobra do ecrã:
- PC (≥1024 px): 3 colunas, 2 linhas;
- tablet: 2 colunas;
- telemóvel: 1 coluna.

1. **O mês corrente** (`useMonthTotals`):
   - por pagar, em destaque;
   - uma barra de pago sobre o total;
   - receitas e saldo;
   - a ligação "Abrir Este mês".
2. **Próximos pagamentos**:
   - os itens do mês corrente por pagar, com data a partir de hoje, ordenados por data, até 6;
   - as faturas previstas aparecem com "≈";
   - a ligação "Ver todos" abre `/app/mes?separador=despesas`;
   - no telemóvel este cartão passa a uma linha no cartão do mês ("próximo: Água, 21-12").
3. **Últimos 12 meses** (ocupa as 2 linhas no PC):
   - o total das faturas e a estimativa dos próximos 12 meses;
   - barras horizontais por tipo de despesa;
   - a ligação para a tarifa social.

   Usa sempre os últimos 12 meses (os separadores de período ficam no detalhe). Inclui as despesas periódicas sem fatura e os gastos e despesas pontuais conforme as caixas "Incluir…" do detalhe, que são a mesma escolha deste dispositivo. Por baixo do total, uma linha diz o que conta ("Só faturas · mudar", "Faturas e despesas sem fatura · mudar", …); "mudar" leva às caixas no detalhe. No telemóvel ficam dois valores pequenos e uma barra única dividida por tipo, com legenda.
4. **Faturas de cada mês** (ocupa 2 colunas no PC): barras simples de 12 meses, com o mês corrente realçado, o valor desse mês e a ligação "Ver detalhe". Segue a mesma escolha das caixas; com despesas incluídas passa a chamar-se "Despesas de cada mês".

**Escolha partilhada.** As duas escolhas "Incluir…" (hoje `useState` e `localStorage` dentro de `HouseholdSection`, com as chaves `faturometro.household.withExpenses` e `withOneOff`) passam para um hook partilhado (`useHouseholdIncludes`), com as mesmas chaves, para os cartões e o detalhe se atualizarem juntos. As caixas não entram no cartão: ocupariam duas linhas no primeiro ecrã do telemóvel.

Sem faturas, os cartões 3 e 4 dão lugar a um cartão "Carrega a primeira fatura", com a mesma ação que a página de Faturas.

### 5. Detalhe

Por baixo do primeiro ecrã, na mesma página, fica a secção "Detalhe" (`id="detalhe"`). É a `HouseholdSection` de hoje, sem alterações: os períodos, as caixas "Incluir…", os totais, os tipos, o gráfico por tipo, a tabela e a nota. As ligações "Ver detalhe" levam lá.

### 6. Textos e testes

- Todos os textos novos vão para `t.home` em `src/i18n/pt-PT.ts`.
- Testes unitários:
  - `alertLevel`: cada regra e os limites de 7 dias;
  - a ordenação dos avisos;
  - a seleção dos próximos pagamentos (função pura em `src/domain/`).
- Verificação no browser com o exemplo, a 1366×768, 768×1024 e 390×844, em tema claro e escuro.
- `pnpm typecheck && pnpm lint && pnpm test` sem erros.
- Uma linha de decisão em `planning/PLAN.md`, secção 16.

## Decisões minhas, para confirmares

- A faixa existe só no Início, não em todas as páginas.
- Os cartões mostram sempre os últimos 12 meses; incluem despesas sem fatura e pontuais conforme as caixas do detalhe (confirmado pelo utilizador).
- Urgente quer dizer 7 dias. O aviso da leitura do contador conta como urgente quando a janela está a ≤7 dias.
- A rotação é de 6 s e só entre os avisos urgentes e de atenção.

## Deixado a quem implementa

- Os nomes exatos dos componentes e ficheiros CSS (dentro de `src/features/alerts/` ou de uma pasta nova `src/features/home/`).
- Os pormenores do gráfico compacto: SVG próprio ou o `BarChart` atual num modo compacto.
