# Início numa só vista — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Início page fits on one screen: a coloured, rotating alerts strip that opens the full list, and four cards (month, upcoming payments, last 12 months by type, invoices of each month), with today's household section kept below as "Detalhe".

**Architecture:** Pure logic in `src/domain/` covers the alert level, sorting, deadline, and upcoming payments, all unit tested. The React pieces live in a new `src/features/home/` folder: the strip, the panel, the cards, and the hooks that gather the data. `HomePage` becomes a thin assembly. The household data computation is pulled out of `HouseholdSection` into a hook that the cards and the detail share, together with a shared store for the "Incluir…" choices.

**Tech Stack:** React 18 + TS strict, Dexie live queries, Vitest (node environment, no component tests: the UI is checked in the browser with the demo).

**Spec:** `docs/superpowers/specs/2026-12-18-home-one-screen-design.md`

## Global Constraints

- Visible text is in European Portuguese with "tu", only in `src/i18n/pt-PT.ts` (new block `t.home`). Code and comments are in English.
- Money is integer cents; format only with `formatCents` from `src/lib/money.ts`.
- Colours come only from the `:root` tokens in `src/index.css`, with a dark version; buttons use only the classes in `src/components/buttons.css`. Chart colours use the `--series-*` tokens of `src/components/chart.css`.
- `URGENT_DAYS = 7`; rotation every `6000` ms, only between urgent and attention items.
- Strip contrast is at least 4.5:1. Attention background `#8a5200` with white text (light mode).
- Touch targets are at least 44 px. Every icon-only button has an `aria-label`.
- No motion under `prefers-reduced-motion: reduce`. Automatic changes use `aria-live="off"`, manual ones `polite`.
- Include choices keep the localStorage keys `faturometro.household.withExpenses` and `faturometro.household.withOneOff`, with values `'1'` and `'0'`.
- Done means `pnpm typecheck && pnpm lint && pnpm test` pass clean.

## Review Focus

- **No alerts at all.** The strip is green and reads "Está tudo em dia", there is no "1 de 0", and the panel opens with the empty text. Test: `stripState([])` in Task 1.
- **An alert dismissed while it is the one shown, or while rotating.** The index is clamped and it never shows "4 de 3". Test: `clampIndex` in Task 1.
- **A profile with no invoices** (a new user, or one with only expenses). The year and chart cards give way to the "Carrega a primeira fatura" card, while the month and upcoming cards still work from expenses. Checked in the browser in Task 7, by signing in as a guest.
- **Past-due deadlines** (a payment due yesterday that is still active). The alert is urgent, not dropped. Test in Task 1.
- **Read-only shared profile (family share).** Dismissing still works, as it does today, and the backup alerts are hidden, as `autoProblem` does today. Kept by moving the existing conditions unchanged in Task 3.

---

### Task 1: Alert level, deadline and order (domain)

**Files:**
- Create: `src/domain/alert-level.ts`
- Test: `src/domain/alert-level.test.ts`

**Interfaces:**
- Consumes: `Alert` from `src/domain/types.ts`; `daysBetween(from, to)` from `src/domain/alerts.ts`.
- Produces:
  - `type AlertLevel = 'urgent' | 'attention' | 'info'`
  - `const URGENT_DAYS = 7`
  - `alertDeadline(alert: Pick<Alert,'kind'|'data'>): string | undefined`. Reads `data.dueDate` for `payment_due`, `data.start` for `meter_reading`, `data.endDate` for `loyalty_ending`, and `data.date` for `renewal`, `premium_notice`, `warranty_ending` and `warranty_proof`. Gives `undefined` for the rest.
  - `alertLevel(alert: Pick<Alert,'kind'|'severity'|'data'>, today: string): AlertLevel`
  - `interface StripItem { key: string; level: AlertLevel; message: string; deadline?: string; createdAt: string }`, the shape every strip and panel row uses.
  - `sortStripItems(items: readonly StripItem[]): StripItem[]`: by level (urgent, attention, info), then the earliest deadline (no deadline last), then the newest `createdAt`.
  - `stripState(items: readonly StripItem[]): { level: AlertLevel | 'ok'; counts: Record<AlertLevel, number>; rotating: StripItem[] }`. `level` is the highest level, or `'ok'` when only info or none. `rotating` holds the sorted urgent and attention items, or the info items when there are none.
  - `clampIndex(index: number, length: number): number` gives 0 when `length` is 0, else `index` modulo `length`.

- [ ] **Step 1: Write the failing tests** in `alert-level.test.ts` (today `2026-12-18`):
  - `payment_due` with `dueDate: '2026-12-21'` and severity info → `'urgent'`; with `'2026-12-26'` (8 days) → `'info'`; with `'2026-12-17'` (past) → `'urgent'`.
  - `meter_reading` with `start '2026-12-20'` and `end '2026-12-23'` → `'urgent'`; with `start '2027-01-10'` → `'info'`.
  - `loyalty_ending` with severity warning and `endDate '2027-01-12'` → `'attention'`; with `endDate '2026-12-24'` → `'urgent'`.
  - `direct_debit_soon` with `debitDate` tomorrow → `'info'`. It has no deadline, so the debit stays info.
  - `price_increase` with severity warning → `'attention'`.
  - `sortStripItems` orders urgent, then attention, then info; within a level the earlier deadline comes first, and an item without a deadline comes after one with a deadline.
  - `stripState([])` → `level 'ok'`, all counts 0, `rotating` `[]`.
  - `stripState` with two info items → `level 'ok'` and `rotating` holds the two infos.
  - `stripState` with one urgent and one info → `level 'urgent'` and `rotating` holds only the urgent one.
  - `clampIndex(3, 3)` → 0; `clampIndex(5, 0)` → 0.
- [ ] **Step 2: Run** `pnpm vitest run src/domain/alert-level.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the functions above. A deadline counts as urgent when `daysBetween(today, deadline) <= URGENT_DAYS`, past dates included. For `meter_reading`, the alert is also urgent while `today <= data.end`. If it is not urgent, `severity === 'warning'` gives `'attention'`, else `'info'`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(home): alert levels for the alerts strip`.

### Task 2: Upcoming payments (domain)

**Files:**
- Create: `src/domain/upcoming.ts`
- Test: `src/domain/upcoming.test.ts`

**Interfaces:**
- Consumes: `MonthSummary` and `MonthItem` from `src/domain/month.ts`.
- Produces: `upcomingPayments(summary: Pick<MonthSummary,'items'>, today: string, limit = 6): MonthItem[]`. It returns the items without `paidOn` and with `date >= today`, sorted by date and then by `amountCents`, descending. Forecast items are included. A statement item (`parts`) counts as one item.

- [ ] **Step 1: Write the failing tests.** Use 4 items: paid on 12-01, unpaid on 12-10 (past), unpaid on 12-21, and a forecast on 12-28. With today `2026-12-18`, the result is `[12-21, 12-28]`. With `limit 1`, only the 12-21 item is returned.
- [ ] **Step 2: Run** `pnpm vitest run src/domain/upcoming.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(home): upcoming payments of the month`.

### Task 3: Alert links and strip items (move out of HomePage)

**Files:**
- Create: `src/features/alerts/alert-href.ts` and `src/features/alerts/alert-href.test.ts`
- Create: `src/features/home/use-strip-items.ts`
- Modify: `src/features/alerts/HomePage.tsx` so that it uses `alertHref` (no behaviour change yet)
- Modify: `src/features/alerts/refresh.ts`, adding `dismissAlerts(repos, ids: string[]): Promise<void>`

**Interfaces:**
- Produces:
  - `alertHref(alert: Pick<Alert,'kind'|'contractId'|'data'>): string`. Moves the nested ternary from `HomePage.tsx:126-139` unchanged.
  - `type HomeStripItem = StripItem & { href?: string; alertId?: string; action?: 'backupNow' }`. `alertId` is set only for rows in the alerts table, which are the ones that can be dismissed.
  - `useStripItems(): HomeStripItem[] | undefined`, already sorted with `sortStripItems`. It merges:
    - the live alerts that have not been dismissed;
    - the system items as `level: 'attention'`, built with the same conditions and messages as today's `HomePage.tsx:54-66`: `auto-backup` with `action 'backupNow'`, then `backup-due` with href `/app/definicoes#${BACKUP_ANCHOR}`, then `admin-contributions` as info and `admin-comescolha` as attention.
    - `createdAt` for the system items is `''`.

- [ ] **Step 1: Write the failing tests** in `alert-href.test.ts`, one per branch of the current ternary: `payment_due` → `'/app/mes?separador=despesas'`; `cheaper_offer` → `'/app/comparar?separador=luz'`; `warranty_ending` → `'/app/contratos?separador=garantias'`; `eredes_mismatch` with `contractId 'c1'` and `data.invoiceId 'i 1'` → `'/app/contratos/c1?carta=estimated_reading&fatura=i%201'`; any other kind → `'/app/contratos/c1'`.
- [ ] **Step 2: Run** `pnpm vitest run src/features/alerts/alert-href.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `alertHref`, use it in `HomePage.tsx`, and add `dismissAlerts` and `useStripItems`. The hook still runs `refreshAlerts` on mount, which moves from `HomePage`.
- [ ] **Step 4: Run** `pnpm vitest run src/features/alerts` and `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit** with `refactor(home): alert links and strip items out of the page`.

### Task 4: Shared "Incluir…" choices and household data hook

**Files:**
- Create: `src/features/household/includes-store.ts` and `src/features/household/includes-store.test.ts`
- Create: `src/features/household/use-household-data.ts`
- Modify: `src/features/household/HouseholdSection.tsx`, which uses both instead of its local `saved`, `remember`, `useState` and `useLiveQuery`

**Interfaces:**
- Produces:
  - `interface Includes { withExpenses: boolean; withOneOff: boolean }`
  - `createIncludesStore(storage: Pick<Storage,'getItem'|'setItem'> | null): { get(): Includes; set(patch: Partial<Includes>): void; subscribe(listener: () => void): () => void }`. The keys and values are those in Global Constraints. When storage is null, or when it throws, the value is kept in memory.
  - `useHouseholdIncludes(): [Includes, (patch: Partial<Includes>) => void]`, a `useSyncExternalStore` over one module-level store built on `localStorage`.
  - `useHouseholdData(period: HouseholdPeriod): HouseholdData | null | undefined`. It returns `null` when there are no invoices, and `undefined` while loading. `HouseholdData` is the object that the `useLiveQuery` in `HouseholdSection.tsx:93-112` returns today, plus `includes`. The derived `expenses` and `oneOff` are already filtered by the includes (`hasAny(...) && with...`), along with `grandTotalCents` and `grandForecastCents`.

- [ ] **Step 1: Write the failing tests** in `includes-store.test.ts` with a fake `Map`-based storage:
  - by default `get()` is `{withExpenses:false, withOneOff:false}`;
  - after `set({withExpenses:true})`, `getItem('faturometro.household.withExpenses') === '1'` and the subscriber is called once;
  - a storage whose `setItem` throws still updates `get()`;
  - `get()` returns the same object when nothing changed. `useSyncExternalStore` needs that.
- [ ] **Step 2: Run** `pnpm vitest run src/features/household/includes-store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the store and the two hooks, then switch `HouseholdSection` to them. Its rendering stays the same.
- [ ] **Step 4: Run** `pnpm vitest run src/features/household`, `pnpm typecheck` and `pnpm lint`. Expected: PASS.
- [ ] **Step 5: Commit** with `refactor(household): shared include choices and data hook`.

### Task 5: Strip tokens, AlertsStrip and AlertsPanel

**Files:**
- Modify: `src/index.css`. Add `--strip-urgent-bg` `#b3261e`, `--strip-urgent-fg` `#ffffff`, `--strip-attention-bg` `#8a5200`, `--strip-attention-fg` `#ffffff`, `--strip-ok-bg` `var(--accent-soft)` and `--strip-ok-fg` `var(--accent-deep)`. The dark versions are urgent `#8c1d18` with `#ffffff`, attention `#7a4a00` with `#ffffff`, and ok unchanged through the existing dark tokens.
- Create: `src/features/home/AlertsStrip.tsx`, `src/features/home/AlertsPanel.tsx`, `src/features/home/use-rotation.ts`, `src/features/home/home.css`
- Modify: `src/i18n/pt-PT.ts`, adding the strip and panel copy to `t.home.alerts`

**Interfaces:**
- Consumes: `HomeStripItem` and `useStripItems` from Task 3; `stripState` and `clampIndex` from Task 1; `dismissAlert` and `dismissAlerts` from `refresh.ts`; `backupNow` from `../backup/auto-backup-store`.
- Produces:
  - `useRotation(length: number, intervalMs: number): { index: number; paused: boolean; setPaused(p: boolean): void; hold(on: boolean): void; go(delta: 1 | -1): void; manual: boolean }`. It does not rotate when `length < 2`, when paused or held, or while `matchMedia('(prefers-reduced-motion: reduce)')` matches; it listens for the media query's `change`. `index` is always `clampIndex(...)`.
  - `<AlertsStrip items={HomeStripItem[]} onOpen={() => void} />`
  - `<AlertsPanel open={boolean} items={HomeStripItem[]} onClose={() => void} />`, a native `<dialog>` opened with `showModal()`, following the pattern of `src/features/spending/LiveReceiptScanner.tsx:43,104`.

Copy (in `t.home.alerts`):
- `urgent(n)`: "1 urgente" / "n urgentes"
- `attention(n)`: "1 de atenção" / "n de atenção"
- `ok`: "Está tudo em dia"
- `okInfo(n)`: "1 aviso para saberes" / "n avisos para saberes"
- `position(i, n)`: "i de n"
- `previous`: "Aviso anterior"; `next`: "Aviso seguinte"; `pause`: "Pausar os avisos"; `play`: "Continuar a passar os avisos"
- `openAll(n)`: "Ver o aviso" / "Ver os n avisos"
- `stripLabel(summary)`: "Avisos: " + summary + ". Abrir a lista"
- `panelTitle(n)`: "Avisos (n)"
- `groups`: `{ urgent: 'Urgente: até 7 dias', attention: 'Atenção', info: 'Para saberes' }`
- `dismiss`: "Dispensar aviso"; `dismissInfo`: "Dispensar os informativos"; `close`: "Fechar"; `empty`: the existing `t.alerts.empty`.

- [ ] **Step 1: Implement** `use-rotation.ts`, then `AlertsStrip`:
  - From 768 px up, it is a `<section aria-label>` holding: the level icon; the count text; the current message as a link to its `href` (plain text when it has none); "i de n"; the buttons ‹, ⏸/▶ and ›; and the button "Ver os n avisos", which calls `onOpen`.
  - Below 768 px, the whole strip is one `<button>` that calls `onOpen`, with the message clamped to 2 lines and the arrows hidden. The strip is `position: sticky; top: var(--header-height, 0)`. Check the header's height variable in `src/app/*.css` and use the one that exists.
  - The level class `alerts-strip--urgent|attention|ok` sets the colours from the tokens.
  - Hold the rotation on `pointerenter`/`pointerleave`, on `focusin`/`focusout`, and on `touchstart` (held until the next tap or until the panel closes).
- [ ] **Step 2: Implement** `AlertsPanel`:
  - Groups go in the order urgent, attention, info; a group with no items is not shown.
  - Each row has a link with `href` that closes the panel on click, an "×" button for rows with `alertId` (`aria-label` = `dismiss`) that calls `dismissAlert`, and the `backupNow` button for the auto-backup row, disabled while it is running, as it is today.
  - The footer button `dismissInfo` calls `dismissAlerts` with the ids of the info rows, and only shows when there are any.
  - Esc and the close button both call `onClose`, and focus returns to the strip.
  - Below 768 px the panel is a bottom sheet (max-height 90 dvh); from 768 px up it is a right panel 420 px wide.
- [ ] **Step 3: Run** `pnpm typecheck && pnpm lint`. Expected: clean.
- [ ] **Step 4: Commit** with `feat(home): alerts strip and alerts panel`.

### Task 6: Home cards

**Files:**
- Create: `src/features/home/HomeCards.tsx` (grid), `MonthCard.tsx`, `UpcomingCard.tsx`, `YearCard.tsx`, `MonthsChartCard.tsx` and `FirstInvoiceCard.tsx`, all in `src/features/home/`
- Modify: `src/features/home/home.css` and `src/i18n/pt-PT.ts` (`t.home.cards`)

**Interfaces:**
- Consumes:
  - `useMonthTotals(month)` from `src/features/month/use-month-totals.ts`. It returns `{ summary: MonthSummary, income }`; check the `incomeMonth` return shape for the income total.
  - `upcomingPayments` from Task 2.
  - `useHouseholdData('last12')` and `useHouseholdIncludes` from Task 4.
  - The item name: move `nameOf` out of `MonthPage.tsx:340-355` into `src/features/month/item-name.ts`, as `itemName(item: MonthItem, data: ItemNameData): string`, with `ItemNameData` holding the maps it reads. Use it in both `MonthPage` and `UpcomingCard`.
- Produces: `<HomeCards />`.

Card rules:
- **MonthCard.** The title is the month's name (`formatMonth`). It shows `toPayCents` large; a bar with width `paidCents / totalCents`, with `aria-hidden` and the values in text beside it; "Pago X de Y"; receitas; saldo (income minus total, as `MonthTotals` computes it, reusing that computation, not a new one); and a link to `/app/mes`.
- **UpcomingCard.** Up to 6 rows: date `dd-mm`, name, and amount, with a "≈ " prefix for `kind === 'forecast'`. It has "Ver todos" → `/app/mes?separador=despesas` and is empty when there are no upcoming payments. Below 768 px the card is hidden and the MonthCard shows `nextLine(name, dd-mm)` instead.
- **YearCard.** It shows the total (`grandTotalCents`) and the forecast (`grandForecastCents`, with "≈").
  - The include line, `includesLine(withExpenses, withOneOff)`, gives one of: "Só faturas", "Faturas e despesas sem fatura", "Faturas e gastos pontuais", "Faturas, despesas sem fatura e gastos pontuais". It is followed by a link "mudar" to `#detalhe-incluir`.
  - Below that come one row per type, with label, amount, %, and a bar coloured `var(--series-<key>)`. The keys are the same as `bySector` in `HouseholdSection`, including `expenses` and `oneOff`.
  - At the bottom is the social tariff link (`t.socialTariff.homeLink`).
- **MonthsChartCard.** 12 simple bars, one per month in `months` (totals including what the includes allow), with the current month in `--accent` and the rest in `--accent-soft`. Its value goes in the heading, with "Ver detalhe" → `#detalhe`. It is `role="img"` with an `aria-label`. The title is `chartTitle(anyIncluded)`: "Faturas de cada mês", or "Despesas de cada mês" when something is included.
- **FirstInvoiceCard.** Shown instead of YearCard and MonthsChartCard when `useHouseholdData` returns `null`. The text is "Carrega a primeira fatura para veres os últimos 12 meses.", with a link to `/app/faturas`.
- **Grid** (`home.css`):
  - from 1024 px up, it is 3 columns and 2 rows filling `calc(100dvh - header - strip - paddings)`, with a minimum of 520 px; YearCard spans 2 rows and MonthsChartCard spans 2 columns;
  - from 768 to 1023 px, it is 2 columns;
  - below 768 px, it is 1 column, and YearCard shows two small values and one bar split by type with a legend.

- [ ] **Step 1: Move `nameOf`** to `item-name.ts` and use it in `MonthPage`. Run `pnpm vitest run src/features/month` and `pnpm typecheck`; expected PASS.
- [ ] **Step 2: Implement** the cards and the grid.
- [ ] **Step 3: Run** `pnpm typecheck && pnpm lint`. Expected: clean.
- [ ] **Step 4: Commit** with `feat(home): summary cards`.

### Task 7: Assemble the page, detail anchor, check, record

**Files:**
- Modify: `src/features/alerts/HomePage.tsx`. The order becomes: the visually hidden h1; the guest notice (unchanged); `AlertsStrip`; `AlertsPanel`; `HomeCards`; then `<section id="detalhe">` with the h2 "Detalhe" (`t.home.detail`) and `HouseholdSection`. The old alerts list, the empty text and the `recent` backup line are removed. The `recent` line moves to the panel footer as muted text.
- Modify: `src/features/household/HouseholdSection.tsx`. Add `id="detalhe-incluir"` on the wrapper of the two include checkboxes.
- Modify: `src/features/alerts/alerts.css`. Remove the rules that are no longer used: `.alerts`, `.alert*`, `.home-link`. Check with grep first that nothing else uses them.
- Modify: `planning/PLAN.md`, adding a row to section 16: "2026-12-18 · Início numa só vista: faixa de avisos com cor (vermelho ≤7 dias, amarelo atenção, verde) que roda e abre a lista; cartões do mês, próximos pagamentos, 12 meses por tipo e faturas por mês; o detalhe de antes fica por baixo; os cartões seguem as caixas Incluir…".

- [ ] **Step 1: Assemble** the page as above.
- [ ] **Step 2: Run** `pnpm typecheck && pnpm lint && pnpm test`. Expected: all pass.
- [ ] **Step 3: Check in the browser.** Run `pnpm dev --port 5199`, then "Ver um exemplo". For each of 1366×768, 768×1024 and 390×844, in light and dark (`browser_emulate_media`), confirm the following.
  - The first screen shows the strip and all the cards without scrolling, at 1366×768 and 390×844.
  - The strip is red with "2 urgentes", rotates, and stops on hover.
  - "Ver os 7 avisos" opens the panel. Dismissing one updates the strip count. "Dispensar os informativos" removes the info alerts.
  - Ticking "Incluir despesas periódicas sem fatura" in the detail changes the YearCard total, its include line and the chart title right away.
  - "mudar" scrolls to the checkboxes.
  - Sign in as a guest with no data: the FirstInvoiceCard shows, and the strip is green or shows the backup warning.
  - Delete `.playwright-mcp` afterwards.
- [ ] **Step 4: Commit** with `feat(home): the home page on one screen` (including `PLAN.md`). Do not push: ask the user first.
