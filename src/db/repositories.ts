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

/**
 * Indexed (clear) fields must match the indexes in CURRENT_SCHEMA (checked by a test).
 * `readOnly`: a profile with someone else's data (family share); only receiving the share
 * and the device-local tables (alerts worked out here, AI usage, queues) write.
 */
export function createRepositories(
  db: ProfileDb,
  key: CryptoKey,
  { readOnly = false }: { readOnly?: boolean } = {},
) {
  const ro = readOnly;
  return {
    providers: new EncryptedTable<Provider>(db.providers, key, ['nif'], ro),
    contracts: new EncryptedTable<Contract>(db.contracts, key, ['providerId', 'sector'], ro),
    invoices: new EncryptedTable<Invoice>(
      db.invoices,
      key,
      ['contractId', 'providerId', 'fileHash', 'docKey', 'issueDate'],
      ro,
    ),
    invoiceLines: new EncryptedTable<InvoiceLine>(db.invoiceLines, key, ['invoiceId'], ro),
    readings: new EncryptedTable<Reading>(
      db.readings,
      key,
      ['invoiceId', 'contractId', 'dateTo'],
      ro,
    ),
    /** Device-local (not in SYNCED_TABLES). */
    aiUsage: new EncryptedTable<AiUsageRecord>(db.aiUsage, key, ['createdAt']),
    alerts: new EncryptedTable<Alert>(db.alerts, key, ['contractId', 'kind']),
    fieldCorrections: new EncryptedTable<FieldCorrection>(
      db.fieldCorrections,
      key,
      ['invoiceId'],
      ro,
    ),
    settings: new EncryptedTable<Settings>(db.settings, key, [], ro),
    expenses: new EncryptedTable<RecurringExpense>(db.expenses, key, [], ro),
    payments: new EncryptedTable<Payment>(db.payments, key, [], ro),
    consumptionProfiles: new EncryptedTable<ConsumptionProfile>(
      db.consumptionProfiles,
      key,
      ['supplyPointId'],
      ro,
    ),
    transactions: new EncryptedTable<SpendingTransaction>(db.transactions, key, [], ro),
    incomes: new EncryptedTable<Income>(db.incomes, key, [], ro),
    warranties: new EncryptedTable<Warranty>(db.warranties, key, [], ro),
    categories: new EncryptedTable<CustomCategory>(db.categories, key, [], ro),
    documents: new DocumentStore(db.documents, key, ro),
    /** Device-local (not in SYNCED_TABLES). */
    pendingPush: new PendingPushStore(db.pendingPush),
    /** Device-local: what this device sent to the family share. */
    shareSent: new ShareSentStore(db.shareSent),
  };
}
