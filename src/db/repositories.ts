import type {
  AiUsageRecord,
  Alert,
  ConsumptionProfile,
  Contract,
  FieldCorrection,
  Income,
  Invoice,
  InvoiceLine,
  Provider,
  Payment,
  Reading,
  RecurringExpense,
  Settings,
  SpendingTransaction,
  Warranty,
  CustomCategory,
} from '../domain/types';
import { DocumentStore } from './documents';
import { EncryptedTable } from './encrypted-table';
import { PendingPushStore } from './pending-push';
import { ShareSentStore } from './share-sent';
import type { ProfileDb } from './schema';

export type Repositories = ReturnType<typeof createRepositories>;

/** Indexed (clear) fields must match the indexes in CURRENT_SCHEMA (checked by a test). */
export function createRepositories(db: ProfileDb, key: CryptoKey) {
  return {
    providers: new EncryptedTable<Provider>(db.providers, key, ['nif']),
    contracts: new EncryptedTable<Contract>(db.contracts, key, ['providerId', 'sector']),
    invoices: new EncryptedTable<Invoice>(db.invoices, key, [
      'contractId',
      'providerId',
      'fileHash',
      'docKey',
      'issueDate',
    ]),
    invoiceLines: new EncryptedTable<InvoiceLine>(db.invoiceLines, key, ['invoiceId']),
    readings: new EncryptedTable<Reading>(db.readings, key, ['invoiceId', 'contractId', 'dateTo']),
    /** Device-local (not in SYNCED_TABLES). */
    aiUsage: new EncryptedTable<AiUsageRecord>(db.aiUsage, key, ['createdAt']),
    alerts: new EncryptedTable<Alert>(db.alerts, key, ['contractId', 'kind']),
    fieldCorrections: new EncryptedTable<FieldCorrection>(db.fieldCorrections, key, ['invoiceId']),
    settings: new EncryptedTable<Settings>(db.settings, key, []),
    expenses: new EncryptedTable<RecurringExpense>(db.expenses, key, []),
    payments: new EncryptedTable<Payment>(db.payments, key, []),
    consumptionProfiles: new EncryptedTable<ConsumptionProfile>(db.consumptionProfiles, key, [
      'supplyPointId',
    ]),
    transactions: new EncryptedTable<SpendingTransaction>(db.transactions, key, []),
    incomes: new EncryptedTable<Income>(db.incomes, key, []),
    warranties: new EncryptedTable<Warranty>(db.warranties, key, []),
    categories: new EncryptedTable<CustomCategory>(db.categories, key, []),
    documents: new DocumentStore(db.documents, key),
    /** Device-local (not in SYNCED_TABLES). */
    pendingPush: new PendingPushStore(db.pendingPush),
    /** Device-local: what this device sent to the family share. */
    shareSent: new ShareSentStore(db.shareSent),
  };
}
