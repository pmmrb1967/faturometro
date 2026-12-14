# Consumos da E-Redes, a seguir — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Check each electricity invoice's kWh against the E-Redes profile (alert + letter on over-billed estimated invoices) and warn bi/tri-horária contracts of the 2027 time periods.

**Architecture:** Pure domain module `src/domain/eredes-check.ts` (invoice comparison and the 2027 notice); `computeAlerts` gains two alert kinds fed with the stored `consumptionProfiles`; the estimated-reading letter gains the E-Redes numbers and can be opened from the alert's link; `EredesSection` shows the table and the 2027 notice.

**Tech Stack:** TypeScript, React 18, Dexie, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-eredes-invoice-check-design.md`

## Global Constraints

- User-visible text in European Portuguese ("tu"), only in `src/i18n/pt-PT.ts`; code and comments in English.
- No Dexie schema change; no new network calls.
- Margins: estimated invoice; E-Redes estimated ≤ 5 % of the period; excess ≥ 20 kWh **and** ≥ 10 % of the E-Redes kWh.
- `eredes_mismatch`: `warning`, key `${contractId}:eredes_mismatch:${invoiceId}`, invoices issued in the last 60 days (`OLD_CHARGES_RECENT_DAYS`).
- `periods_2027`: `info`, key `${contractId}:periods_2027`, `today` in `2027-06-01`…`2027-12-31`, active electricity contracts with `cycle` `bi` or `tri`.
- Letters cite no laws or deadlines.
- Done means `pnpm typecheck && pnpm lint && pnpm test` clean.

## Review Focus

- Invoice period only partly covered by the profile (file imported before the period ended) → no comparison row, no alert.
- Invoice with real reading that carries a catch-up of earlier estimates → never an alert.
- Profile of another CPE, or contract without CPE → nothing.
- Readings in `m3` or with no readings → not counted as estimated; table uses energy lines.
- Simple-tariff contract, or the date outside the 2027 window → no `periods_2027` alert.

---

### Task 1: Invoice comparison and 2027 notice (domain)

**Files:**
- Create: `src/domain/eredes-check.ts`
- Test: `src/domain/eredes-check.test.ts`

**Interfaces:**
- Produces:
  - `export const EREDES_MIN_EXCESS_KWH = 20; EREDES_MIN_EXCESS_SHARE = 0.1; EREDES_MAX_ESTIMATED_SHARE = 0.05;`
  - `export interface InvoiceCheck { invoiceId: string; issueDate: IsoDate; periodStart: IsoDate; periodEnd: IsoDate; billedKwh: number; eredesKwh: number; differenceKwh: number; estimated: boolean; overbilled: boolean; underbilled: boolean }` (`underbilled`: estimated, same margins, E-Redes above the invoice)
  - `export function checkInvoices(invoices: Invoice[], readings: Reading[], lines: InvoiceLine[], profile: ConsumptionProfile): InvoiceCheck[]` — newest first; only invoices with `periodStart`/`periodEnd` whose every day (inclusive) is in `profile.days`, and with billed kWh > 0. Billed kWh: sum of the invoice's `unit === 'kWh'` readings; if none, sum of `kind === 'energy'` lines with `unit === 'kWh'` quantities. `estimated`: some kWh reading has `readingType === 'estimated'`.
  - `export const PERIODS_2027_ALERT_FROM = '2027-06-01'; PERIODS_2027_ALERT_TO = '2027-12-31';`
  - `export interface Periods2027Notice { cycleType: 'daily' | 'weekly'; tri: boolean; kwhLeavingEmpty?: number }`
  - `export function periods2027Notice(contract: Contract, profile: ConsumptionProfile | undefined, today: IsoDate): Periods2027Notice | null` — null unless sector electricity and `cycle` bi/tri; `cycleType` defaults to `daily`; `kwhLeavingEmpty` = `profileUsage(profile,'pre-2027',today).byCycle[c].empty − profileUsage(profile,'2027',today).byCycle[c].empty`, rounded, only when both are non-null and the result > 0.

- [ ] **Step 1: Write the failing tests** — build a profile helper with days of 10 000 Wh each (10 kWh/day) and splits filled so `pre-2027` daily empty = 4000 Wh and `2027` daily empty = 3500 Wh. Cases:
  - `checkInvoices`: 30-day period fully covered (300 kWh E-Redes), estimated reading 360 kWh → `overbilled: true`, `differenceKwh: 60`.
  - excess 25 kWh on 300 (8 %) → `overbilled: false`; excess 20 on 150 kWh (≥10 %) → true; excess 19 → false.
  - same 360 kWh but `readingType: 'real'` → `overbilled: false`, row present.
  - E-Redes `estimatedWh` = 6 % of the period → `overbilled: false`.
  - one day missing from the profile → no row.
  - no readings, energy lines 200 + 160 kWh → `billedKwh: 360`, `estimated: false`.
  - estimated 240 kWh vs 300 → `underbilled: true`.
  - rows newest first.
  - `periods2027Notice`: simple → null; gas → null; bi without `cycleType` → `{cycleType:'daily', tri:false}`; tri weekly → `tri:true, cycleType:'weekly'`; with a 365-day profile → `kwhLeavingEmpty: 183` (0,5 kWh × 365 rounded); profile with 100 days → no `kwhLeavingEmpty`.
- [ ] **Step 2:** `pnpm vitest run src/domain/eredes-check.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement per the Interfaces block.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(eredes): compare invoices with the E-Redes consumption`.

### Task 2: Alerts on Início

**Files:**
- Modify: `src/domain/types.ts` (`Alert.kind` += `'eredes_mismatch' | 'periods_2027'`)
- Modify: `src/domain/alerts.ts` (`AlertInput.consumptionProfiles?: ConsumptionProfile[]`; two rules in `perContract`)
- Modify: `src/features/alerts/refresh.ts` (load `repos.consumptionProfiles.list()`; messages)
- Modify: `src/features/alerts/HomePage.tsx` (link)
- Modify: `src/i18n/pt-PT.ts` (`t.alerts.messages.eredesMismatch`, `periods2027`)
- Test: `src/domain/alerts.test.ts`

**Interfaces:**
- Consumes: `checkInvoices`, `periods2027Notice`, `sameSupplyPoint`.
- Produces: alert `data` for `eredes_mismatch`: `{ invoiceId, issueDate, periodStart, periodEnd, billedKwh, eredesKwh }` (kWh rounded to integers); for `periods_2027`: `{ cycleType, tri, kwhLeavingEmpty? }`.

- [ ] **Step 1: Failing tests** in `describe('E-Redes check')`: overbilled estimated invoice issued 10 days ago → one `eredes_mismatch` with key `c1:eredes_mismatch:<id>` and `data.billedKwh`/`eredesKwh`; issued 61 days ago → none; profile of another CPE → none. `describe('2027 time periods')`: bi contract, today `2027-06-01` → `periods_2027` with key `c1:periods_2027`; `2027-05-31` and `2028-01-01` → none; simple → none.
- [ ] **Step 2:** `pnpm vitest run src/domain/alerts.test.ts` → FAIL.
- [ ] **Step 3:** Implement. Messages:
  - `eredesMismatch(label, date, billed, eredes)`: `` `${label}: a fatura de ${date} cobrou ${billed} kWh com leitura estimada, mas a E-Redes registou ${eredes} kWh no mesmo período. Podes reclamar.` ``
  - `periods2027(label, cycleType, kwh?)`: daily `` `${label}: no 2.º semestre de 2027 a E-Redes muda os horários do teu contador e o vazio passa a ser das 22:30 às 08:30. Se programas máquinas para as 22:00, muda-as para depois das 22:30.` ``; weekly `` `${label}: no 2.º semestre de 2027 a E-Redes muda os horários do teu contador: nos dias úteis o vazio passa a ser das 00:30 às 07:30 e ao sábado deixa de haver vazio a partir das 17:00.` ``; with `kwh` append `` ` Com o teu consumo, cerca de ${kwh} kWh por ano deixariam de ser vazio.` ``
  - HomePage link for `eredes_mismatch`: `` `/app/contratos/${contractId}?carta=estimated_reading&fatura=${data.invoiceId}` ``.
- [ ] **Step 4:** Tests PASS.
- [ ] **Step 5:** Commit `feat(alerts): E-Redes mismatch and 2027 time periods`.

### Task 3: The letter with the E-Redes numbers

**Files:**
- Modify: `src/features/letters/letters.ts`, `src/features/letters/LettersSection.tsx`, `src/i18n/pt-PT.ts`
- Test: `src/features/letters/letters.test.ts`

**Interfaces:**
- `LetterData.eredesMismatch?: { issueDate: string; periodStart: string; periodEnd: string; billedKwh: number; eredesKwh: number }`
- `loadLetterData(repos, contract, invoiceId?: string)`: with `invoiceId`, the `eredes_mismatch` alert of that invoice; otherwise the newest `eredes_mismatch` of the contract.
- `LettersSection` reads `carta` and `fatura` with `useSearchParams`; when `carta` is a kind of `letterKinds(contract)`, opens it once on mount and scrolls the section into view.

- [ ] **Step 1: Failing test:** `buildLetter('estimated_reading', {...data, eredesMismatch: {issueDate:'2026-11-12', periodStart:'2026-10-10', periodEnd:'2026-11-09', billedKwh: 412, eredesKwh: 298}}, today)` contains `412 kWh` and `298 kWh` and `12-11-2026` (match `formatIsoDate`'s output).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Copy `t.contracts.letters.eredesMismatch(date, start, end, billed, eredes)`: `` `A fatura de ${date}, do período de ${start} a ${end}, cobrou ${billed} kWh com base numa leitura estimada. Segundo os consumos registados pelo contador e disponibilizados pela E-Redes, o consumo real nesse período foi de ${eredes} kWh.` `` — placed as its own paragraph before `estimatedAsk`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(letters): E-Redes numbers in the estimated reading letter`.

### Task 4: Table and 2027 notice in the E-Redes section, docs

**Files:**
- Modify: `src/features/consumption/EredesSection.tsx`, `src/features/consumption/eredes.css`, `src/i18n/pt-PT.ts`
- Modify: `docs/eredes-xlsx.md` ("Na app"), `planning/PLAN.md` (tick the box, decision in §16)

- [ ] **Step 1:** Show the 2027 notice for bi/tri contracts (also without a profile), using `periods2027Notice` and the alert copy without the label (new keys `t.contracts.eredes.periods2027Daily/Weekly`, tri addition: daily `A ponta passa a ser das 17:30 às 21:30.`; weekly `Nos dias úteis, a ponta passa a ser das 17:00 às 22:00 no inverno e das 19:30 às 22:30 no verão.`). Section rendered for bi/tri contracts even in read-only mode without a profile only for the notice.
- [ ] **Step 2:** Table "Faturas e E-Redes": period, faturado, E-Redes, diferença (signed); "estimada" marker; `underbilled` note `Vem aí um acerto de cerca de ${kwh} kWh.`; hidden without rows. Data: the contract's invoices, readings and lines via `useLiveQuery` (`findBy('contractId')`, lines by invoice ids). Colours only from tokens.
- [ ] **Step 3:** Docs as listed.
- [ ] **Step 4:** `pnpm typecheck && pnpm lint && pnpm test` → clean. Check in the browser (`pnpm dev`) the contract page and Início with a synthetic profile.
- [ ] **Step 5:** Commit `feat(eredes): invoice table and 2027 notice on the contract`, then push (authorised by the user).
