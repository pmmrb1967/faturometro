import { t } from '../../i18n/pt-PT';
import { InvoiceList } from '../invoices/InvoiceList';
import { useReadOnly } from '../share/read-only';
import { WarrantyDocuments } from '../warranties/WarrantyDocuments';
import { AddInvoice } from './AddInvoice';
import { ProviderCoverage } from './ProviderCoverage';
import '../insurance/insurance.css';

export function InvoicesPage() {
  const readOnly = useReadOnly();
  return (
    <>
      <h1>{t.nav.invoices}</h1>
      {!readOnly && <AddInvoice />}
      <ProviderCoverage />
      <InvoiceList />
      <WarrantyDocuments />
    </>
  );
}
