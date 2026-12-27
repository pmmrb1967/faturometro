/** Shared domain types (PLAN.md section 7). Money in integer cents; dates as ISO YYYY-MM-DD. */
import type { Cents } from '../lib/money';
import type { MeterCycle, MeterPeriod, PeriodsMap } from './time-cycles';

export type Sector =
  'telecom' | 'electricity' | 'gas' | 'water' | 'insurance' | 'transport' | 'other';
export type Confidence = 'high' | 'low';
export type Source = 'qr' | 'parser' | 'ai' | 'manual';
export type IsoDate = string;
export type IsoDateTime = string;
/** Services of a telecom contract, in this display order. */
export const TELECOM_SERVICES = ['internet', 'tv', 'landline', 'mobile'] as const;
export type TelecomService = (typeof TELECOM_SERVICES)[number];

/** Present on every stored record, for the optional sync. */
export interface SyncMeta {
  id: string;
  updatedAt: IsoDateTime;
  deletedAt?: IsoDateTime;
}

export interface Provider extends SyncMeta {
  /** Field A of the fiscal QR code. */
  nif: string;
  name: string;
  sectors: Sector[];
  parserId?: string;
}

/** What an insurance policy covers, as printed on its receipts (the newest one wins). */
export interface InsuranceDetails {
  /** Product and option ("Automóvel Ligeiros", "Mais"). */
  product?: string;
  option?: string;
  policyNumber?: string;
  /** What is insured ("FORD Kuga Diesel", "Recheio e imóvel"). */
  insuredObject?: string;
  /** Insured capitals ("Imóvel" 285 149,24 €). */
  capitals?: { name: string; capitalCents: Cents }[];
  /** From the renewal letter: what the next year will cost, before it is paid. */
  renewal?: InsuranceRenewal;
  /** From the particular conditions: every coverage, its capital and deductible. */
  coverages?: InsuranceCoverage[];
  annualPremiumCents?: Cents;
  /** How many people the policy covers (health insurance); names are never kept. */
  insuredPersons?: number;
  /** When the contract started: it renews every year on this day. */
  startDate?: IsoDate;
  /** Car insurance bonus/malus index, in percent. */
  bonusMalusPct?: number;
  /** Proposals from other insurers, typed by the user to compare. */
  proposals?: InsuranceProposal[];
}

export interface InsuranceRenewal {
  date: IsoDate;
  currentCents: Cents;
  nextCents: Cents;
  /** What the insurer says changed the premium ("Inflação de mercado" 6,9 %). */
  factors?: { name: string; pct: number }[];
  /** Insured capitals now and next year. */
  capitals?: { name: string; currentCents: Cents; nextCents: Cents }[];
}

/** One coverage of a proposal from another insurer, typed by the user. */
export interface ProposalCoverage {
  /** Name of the current policy's coverage this answers to. */
  name: string;
  included: boolean;
  capitalCents?: Cents;
  deductibleCents?: Cents;
}

export interface InsuranceProposal {
  id: string;
  insurer: string;
  annualPremiumCents: Cents;
  coverages: ProposalCoverage[];
  createdAt: IsoDateTime;
}

export interface InsuranceCoverage {
  name: string;
  /** As printed ("6 450 000,00 €", "Conforme Cond. Gerais e/ou Especiais"). */
  capital?: string;
  capitalCents?: Cents;
  deductible?: string;
  /** Health insurance: share paid in the insurer's network ("Seguradora 100 % · cliente 0 %"). */
  network?: string;
  /** Health insurance: share paid by reimbursement, outside the network. */
  reimbursement?: string;
  /** Waiting period before the coverage applies ("180 dias"). */
  waitingPeriod?: string;
}

export interface Contract extends SyncMeta {
  providerId: string;
  sector: Sector;
  label: string;
  customerNumber?: string;
  /** CPE (electricity) or CUI (gas). */
  supplyPointId?: string;
  tariffName?: string;
  loyaltyEndDate?: IsoDate;
  /** Monthly price with VAT the user says was contracted (fixed-price sectors), entered by hand. */
  monthlyPriceCents?: Cents;
  /** The amount follows usage (tolls, parking): no price rise alert, forecast from the average. */
  usageBased?: boolean;
  electricity?: {
    powerKva: number;
    cycle: 'simple' | 'bi' | 'tri';
    cycleType?: 'daily' | 'weekly';
    socialTariff: boolean;
  };
  gas?: {
    /** Consumption tier (escalão 1–4), from the invoice or chosen by the user. */
    escalao?: 1 | 2 | 3 | 4;
    /** Distribution operator: ERSE ORD code, or 'unknown'. Chosen by the user. */
    distributor?: string;
  };
  insurance?: InsuranceDetails;
  /** Prices the supplier announced by letter, oldest first. */
  priceNotices?: PriceNotice[];
  telecom?: {
    services: TelecomService[];
    /** Read from an invoice and not yet confirmed by the user. */
    fromInvoice?: boolean;
  };
  active: boolean;
  /** Paid by direct debit, said by the user (for invoices that do not print the debit date). */
  directDebit?: boolean;
  /** Date the user changed supplier (the contract ended). */
  endedAt?: IsoDate;
  /** Category of its invoices on "Resumo", chosen by the user; otherwise, from the sector. */
  category?: CategoryId;
  /** The contract that replaced this one (same sector, new supplier). */
  replacedById?: string;
  createdAt: IsoDateTime;
}

/** Prices announced in a supplier's letter, only those that apply to the contract (without VAT). */
export interface PriceNotice {
  effectiveDate: IsoDate;
  /** €/day: contracted power (electricity) or fixed term (gas), network tariffs included. */
  fixedPerDay?: string;
  /** €/kWh, network tariffs included; 'simple' is also the price of gas. */
  energy: Partial<Record<'simple' | 'off_empty' | 'empty', string>>;
}

/** First and last day to send a meter reading (both included). */
export interface ReadingWindow {
  start: IsoDate;
  end: IsoDate;
}

/** One kind of telecom usage outside the package ("Tráfego de dados em roaming"). */
export interface ExtraUsage {
  description: string;
  /** Without VAT, rounded to the cent. */
  amountCents: Cents;
}

export interface Invoice extends SyncMeta {
  contractId: string;
  providerId: string;
  fileHash: string;
  /** SHA-256 of issuer NIF + field G: deduplication without storing the number in clear. */
  docKey?: string;
  docType: string;
  /** Field G of the QR code. */
  docId?: string;
  atcud?: string;
  issueDate: IsoDate;
  periodStart?: IsoDate;
  periodEnd?: IsoDate;
  dueDate?: IsoDate;
  /** Days to send the next meter reading, as printed on the invoice. */
  readingWindow?: ReadingWindow;
  /** Paid by direct debit on this day, as printed on the invoice. */
  directDebitDate?: IsoDate;
  /** Telecom usage billed outside the package, without VAT (only the non-zero ones). */
  extraUsage?: ExtraUsage[];
  totalCents: Cents;
  vatCents?: Cents;
  qrStatus: 'ok' | 'missing' | 'invalid';
  validation: 'passed' | 'failed' | 'not_checked';
  sources: Partial<Record<string, Source>>;
  confidence: Partial<Record<string, Confidence>>;
  parserId?: string;
  parserVersion?: string;
  createdAt: IsoDateTime;
}

export type ConsumptionPeriod = 'empty' | 'off_empty' | 'full' | 'peak';

export interface InvoiceLine extends SyncMeta {
  invoiceId: string;
  kind:
    | 'base_fee'
    | 'addon'
    | 'equipment'
    | 'discount'
    | 'usage'
    | 'energy'
    | 'power'
    | 'tax'
    | 'other';
  description: string;
  amountCents: Cents;
  quantity?: number;
  unit?: 'kWh' | 'm3' | 'day' | 'month' | 'min' | 'GB';
  /** €/unit with up to 6 decimal places, kept as a decimal string to avoid float drift. */
  unitPrice?: string;
  period?: ConsumptionPeriod;
  /** Days the line covers, when printed: a price that changes mid-invoice splits a line in two. */
  dateFrom?: IsoDate;
  dateTo?: IsoDate;
  /** Order on the invoice (from 0). Missing on lines saved before 2026-12-27. */
  position?: number;
}

export interface Reading extends SyncMeta {
  invoiceId: string;
  contractId: string;
  period?: ConsumptionPeriod;
  quantity: number;
  unit: 'kWh' | 'm3';
  readingType: 'real' | 'estimated' | 'customer';
  dateFrom: IsoDate;
  dateTo: IsoDate;
}

export interface Alert extends SyncMeta {
  contractId: string;
  kind:
    | 'loyalty_ending'
    | 'price_increase'
    | 'estimated_readings'
    | 'missing_invoice'
    | 'cheaper_offer'
    | 'invoice_audit'
    | 'renewal'
    | 'premium_notice'
    | 'meter_reading'
    | 'old_charges'
    | 'social_tariff_lost'
    | 'payment_due'
    | 'social_tariff_suggestion'
    | 'direct_debit_soon'
    | 'warranty_ending'
    | 'warranty_proof'
    | 'eredes_mismatch'
    | 'periods_2027';
  severity: 'info' | 'warning';
  message: string;
  data?: Record<string, unknown>;
  createdAt: IsoDateTime;
  dismissedAt?: IsoDateTime;
}

export interface FieldCorrection extends SyncMeta {
  invoiceId: string;
  field: string;
  extracted: unknown;
  corrected: unknown;
  source: Source;
  createdAt: IsoDateTime;
}

/**
 * A household expense paid without an invoice in the app (rent, condominium,
 * school), typed by the user once and shown in the months it is due.
 */
export interface RecurringExpense extends SyncMeta {
  name: string;
  /** Amount from `startMonth`, until the first of `amountChanges`. */
  amountCents: Cents;
  /** Later amounts (a yearly update…), by the month they start; earlier months keep theirs. */
  amountChanges?: { fromMonth: string; amountCents: Cents }[];
  /** Due every this many months (1 for a one-off expense). */
  everyMonths: 1 | 2 | 3 | 4 | 6 | 12;
  /**
   * Paid once (works, a new fridge): `endMonth` equals `startMonth`, so it is due
   * only then. No longer written: one-off expenses are {@link SpendingTransaction}s
   * with `toPay`, and older ones are moved there (`features/month/one-off-migration.ts`).
   */
  oneOff?: true;
  /** Day of the month it is due (shorter months use their last day). */
  dueDay: number;
  /** First month (YYYY-MM); with `everyMonths`, it also sets which months. */
  startMonth: string;
  /** Last month (YYYY-MM), when it stopped. */
  endMonth?: string;
  /**
   * Added with its past months already paid: what was due before this day
   * counts as paid on its due date, unless the user unticks that month.
   */
  paidUntil?: IsoDate;
  /**
   * Paid by direct debit or a standing transfer: from its due day on, each month
   * counts as paid, unless the user unticks it (the debit failed).
   */
  directDebit?: boolean;
  /** Category on "Resumo" ("other" when missing or deleted). */
  category?: CategoryId;
  createdAt: IsoDateTime;
}

export type SpendingCategory =
  | 'food'
  | 'home'
  | 'bills'
  | 'transport'
  | 'health'
  | 'education'
  | 'leisure'
  | 'shopping'
  | 'insurance'
  | 'other';

/** A category the user added in Definições (`c-` and a random id). */
export type CustomCategoryId = `c-${string}`;

/** The app's categories and the user's. An unknown id (deleted elsewhere) counts as "other". */
export type CategoryId = SpendingCategory | CustomCategoryId;

/** A category of "Resumo" added by the user, with what it is for. */
export interface CustomCategory extends SyncMeta {
  id: CustomCategoryId;
  name: string;
  /** What goes in it, shown when choosing a category. */
  note?: string;
  createdAt: IsoDateTime;
}

/**
 * One-off expense on "Este mês": a purchase already made (typed or read from
 * the QR code of a receipt) or one still to pay (works, a new appliance).
 * Invoices and recurring expenses are not copied here.
 */
export interface SpendingTransaction extends SyncMeta {
  /** Day of the purchase or, with `toPay`, the day it is due. */
  date: IsoDate;
  /** Still to pay: due on `date`, paid when the user ticks it. */
  toPay?: true;
  /** Day it was paid, when not `date` (ticked after being due). */
  paidOn?: IsoDate;
  /** Negative for a refund or a credit note. */
  amountCents: Cents;
  category: CategoryId;
  /** May be empty: the category then names the line. */
  description: string;
  source: 'manual' | 'qr';
  /** Field A of the QR code. */
  issuerNif?: string;
  /** Same key as {@link Invoice.docKey}; it also sets the id, so devices write one record. */
  docKey?: string;
  createdAt: IsoDateTime;
}

export type ItemCategory =
  'large_appliance' | 'small_appliance' | 'electronics' | 'computing' | 'furniture' | 'other';

export type RetiredReason = 'broken' | 'sold' | 'given' | 'other';

/** A photo of a household item, kept in `documents` (encrypted, like invoices). */
export interface ItemPhoto {
  fileHash: string;
  kind: 'item' | 'label' | 'other';
  /** When it was taken: EXIF DateTimeOriginal, else the file's date. */
  takenAt?: IsoDateTime;
  takenAtSource?: 'exif' | 'file';
}

/**
 * Something the household owns (an appliance, works, furniture), kept until the
 * user retires or deletes it, with photos for the home insurance. It may have a
 * legal warranty: from the day it was delivered, for `months` (DL 84/2021: 36,
 * or 18 agreed for a used good; docs/garantias.md). `deliveryDate` and `months`
 * are both present (a warranty) or both absent (none recorded). Stored in the
 * table `warranties`. The invoice or receipt is kept in `documents` by `fileHash`.
 */
export interface HouseholdItem extends SyncMeta {
  product: string;
  category?: ItemCategory;
  brand?: string;
  model?: string;
  serialNumber?: string;
  /** Where it is (Cozinha, Sala…), free text. */
  room?: string;
  /** Shop or company that sold it (optional). */
  seller?: string;
  /** Absent for an old item whose date is not known. */
  purchaseDate?: IsoDate;
  /** The warranty runs from this day. */
  deliveryDate?: IsoDate;
  months?: number;
  priceCents?: Cents;
  /** The user's own estimate of what it is worth today (never computed by the app). */
  currentValueCents?: Cents;
  /** File of the invoice or receipt, in `documents`. */
  fileHash?: string;
  photos?: ItemPhoto[];
  /** The one-off expense it came from, if any. */
  transactionId?: string;
  notes?: string;
  /** No longer in use (broken, sold, given away). */
  retiredOn?: IsoDate;
  retiredReason?: RetiredReason;
  createdAt: IsoDateTime;
}

/** A household item with a warranty recorded. */
export type ItemWithWarranty = HouseholdItem & { deliveryDate: IsoDate; months: number };

/** @deprecated Use {@link HouseholdItem}; kept while the code moves to the new name. */
export type Warranty = HouseholdItem;

export type IncomeKind = 'salary' | 'rent' | 'interest' | 'dividends' | 'bonus' | 'other';

/**
 * Money coming in, on the page "Gastos": what reaches the account, with no tax
 * reckoning. Repeats like a {@link RecurringExpense}, with the same fields.
 */
export interface Income extends SyncMeta {
  kind: IncomeKind;
  /** May be empty: the kind then names the line. */
  name: string;
  /** Amount from `startMonth`, until the first of `amountChanges`. */
  amountCents: Cents;
  amountChanges?: { fromMonth: string; amountCents: Cents }[];
  /** Every this many months (1 for a one-off income). */
  everyMonths: 1 | 2 | 3 | 4 | 6 | 12;
  /** Comes in once: `endMonth` equals `startMonth`. */
  oneOff?: true;
  /** Day of the month it comes in (shorter months use their last day). */
  dueDay: number;
  /** First month (YYYY-MM); with `everyMonths`, it also sets which months. */
  startMonth: string;
  /** Last month (YYYY-MM), when it stopped. */
  endMonth?: string;
  createdAt: IsoDateTime;
}

/**
 * "Paid" mark the user sets on an invoice or on one month of a recurring
 * expense. The id is derived from what is paid ({@link paymentId}), so two
 * devices marking the same thing write the same record.
 */
export interface Payment extends SyncMeta {
  invoiceId?: string;
  expenseId?: string;
  /** YYYY-MM, for a recurring expense. */
  month?: string;
  /** Set when the user marks it as paid. */
  paidOn?: IsoDate;
  /** The user says it is not paid (a direct debit that failed): no automatic mark. */
  unpaid?: true;
}

/** Wh in the empty, full and peak hours of a meter cycle. */
export type PeriodSplit = Record<MeterPeriod, number>;

/** One Lisbon day of an E-Redes export, summed from its quarter hours. */
export interface ConsumptionDay {
  date: IsoDate;
  /** Whole Wh. */
  wh: number;
  /** Wh of the quarter hours E-Redes estimated (meter not read). */
  estimatedWh?: number;
  /** The same Wh split by period, for each map and cycle (docs/time-cycles.md). */
  split: Record<PeriodsMap, Record<MeterCycle, PeriodSplit>>;
}

/**
 * Consumption of a supply point from the 15-minute export of the E-Redes
 * Balcão Digital (docs/eredes-xlsx.md), kept as daily sums: the quarter hours
 * themselves are not stored. One per CPE; a new file replaces it.
 */
export interface ConsumptionProfile extends SyncMeta {
  /** CPE, without spaces. */
  supplyPointId: string;
  /** First and last day in the file. */
  dateFrom: IsoDate;
  dateTo: IsoDate;
  /** Oldest first. */
  days: ConsumptionDay[];
  /** Quarter hours missing in the file (e.g. the repeated hour in October). */
  missingQuarters: number;
  importedAt: IsoDateTime;
}

/** One AI request, kept on this device only (PLAN.md §10: tokens per call, locally). */
export interface AiUsageRecord extends SyncMeta {
  createdAt: IsoDateTime;
  task: 'extract' | 'proposal' | 'explain' | 'letter' | 'test';
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  /** Millionths of a US dollar (integer), from the list prices in src/ai/models.ts. */
  costMicroUsd: number;
}

/** The free AI of the project, Gemini or Claude with the user's own key, or no AI. */
export type AiMode = 'free' | 'gemini' | 'anthropic' | 'none';

export interface Settings extends SyncMeta {
  id: 'settings';
  /**
   * Which AI reads and writes (Settings, "Inteligência artificial"). Unset in older
   * settings: Claude when there is an Anthropic key, else the free AI.
   */
  aiMode?: AiMode;
  /** Replaced by aiMode; still read from older settings, never written. */
  aiProvider?: 'anthropic';
  /** The user's Anthropic key. */
  aiApiKey?: string;
  /** Anthropic model. */
  aiModel?: string;
  /** The user's Google Gemini key. */
  aiGeminiKey?: string;
  aiGeminiModel?: string;
  aiAutoSend: boolean;
  /** Holder's NIF, tried first to open password-protected PDFs. */
  ownNif?: string;
  keepOriginalFiles: boolean;
  priceIncreaseThresholdPct: number;
  loyaltyAlertDays: number[];
  autoLockMinutes: number;
  /** Large family (5+ people): reduced VAT on up to 300 kWh per 30 days. */
  largeFamily: boolean;
  /** Minimum estimated yearly saving for a "cheaper offer" alert (PLAN.md §9). */
  cheaperOfferMinSavingCents: number;
  /** Legacy: receipts, income and "Resumo" used to be hidden behind it; now always shown and ignored. */
  spendingEnabled: boolean;
  /** Date of the last backup exported (`YYYY-MM-DD`), for the reminder on the home page. */
  lastBackupAt?: string;
  /**
   * The read-only family share this account owns (src/share/). Synced with the settings
   * (encrypted with the master key), so every device of the owner can send to it; never
   * sent to the share itself.
   */
  familyShare?: FamilyShareSettings;
}

/** What can be shared with the family, by kind of data (Definições → Partilhar com a família). */
export type ShareGroup = 'bills' | 'spending' | 'incomes' | 'items';

export interface FamilyShareSettings {
  serverUrl: string;
  shareId: string;
  keyVersion: number;
  /** The share key (AES-GCM 256, raw, base64). */
  key: string;
  /** What is shared; a missing group counts as shared (all on by default). */
  groups: Partial<Record<ShareGroup, boolean>>;
}
