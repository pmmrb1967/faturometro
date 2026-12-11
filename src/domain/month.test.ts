import { describe, expect, it } from 'vitest';
import {
  addMonthsTo,
  countedTransactions,
  debitDateOf,
  expenseActive,
  expenseAmount,
  expenseDueDate,
  groupStatements,
  invoicePaid,
  nextExpenseMonth,
  monthSummary,
  paymentId,
  sortMonthItems,
  transactionPaidOn,
  uncheckAction,
  withAmountFrom,
  withTransactionPaid,
  type MonthItem,
  type MonthOrder,
} from './month';
import type { Contract, Invoice, Payment, RecurringExpense } from './types';

const META = { updatedAt: '2026-01-01T00:00:00.000Z' };

function invoice(id: string, issueDate: string, totalCents: number, dueDate?: string): Invoice {
  return {
    ...META,
    id,
    contractId: 'c1',
    providerId: 'p1',
    fileHash: id,
    docType: 'FT',
    issueDate,
    ...(dueDate ? { dueDate } : {}),
    totalCents,
    qrStatus: 'ok',
    validation: 'passed',
    sources: {},
    confidence: {},
    createdAt: `${issueDate}T10:00:00.000Z`,
  };
}

function expense(overrides: Partial<RecurringExpense> = {}): RecurringExpense {
  return {
    ...META,
    id: 'e1',
    name: 'Renda',
    amountCents: 65000,
    everyMonths: 1,
    dueDay: 8,
    startMonth: '2026-01',
    createdAt: META.updatedAt,
    ...overrides,
  };
}

const paid = (id: string, paidOn = '2026-10-05'): Payment => ({ ...META, id, paidOn });

describe('addMonthsTo', () => {
  it('moves across years', () => {
    expect(addMonthsTo('2026-12', 1)).toBe('2027-01');
    expect(addMonthsTo('2026-01', -1)).toBe('2025-12');
    expect(addMonthsTo('2026-10', 14)).toBe('2027-12');
  });
});

describe('nextExpenseMonth', () => {
  it('the next month it is due, after the one shown', () => {
    const quarterly = expense({ everyMonths: 3, startMonth: '2026-02' });
    expect(nextExpenseMonth(quarterly, '2026-02')).toBe('2026-05');
    expect(nextExpenseMonth(quarterly, '2026-03')).toBe('2026-05');
    expect(nextExpenseMonth(quarterly, '2026-12')).toBe('2027-02');
  });

  it('its first month, when it has not started yet', () => {
    const yearly = expense({ everyMonths: 12, startMonth: '2027-04' });
    expect(nextExpenseMonth(yearly, '2026-12')).toBe('2027-04');
  });

  it('none when it ends before it is due again', () => {
    const quarterly = expense({ everyMonths: 3, startMonth: '2026-02', endMonth: '2026-06' });
    expect(nextExpenseMonth(quarterly, '2026-05')).toBeNull();
    expect(nextExpenseMonth(quarterly, '2026-07')).toBeNull();
  });
});

describe('expenseDueDate', () => {
  it('in the months it is due, from the start and up to the end', () => {
    const quarterly = expense({ everyMonths: 3, startMonth: '2026-02', endMonth: '2026-11' });
    expect(expenseDueDate(quarterly, '2026-01')).toBeNull();
    expect(expenseDueDate(quarterly, '2026-02')).toBe('2026-02-08');
    expect(expenseDueDate(quarterly, '2026-03')).toBeNull();
    expect(expenseDueDate(quarterly, '2026-11')).toBe('2026-11-08');
    expect(expenseDueDate(quarterly, '2027-02')).toBeNull();
  });

  it('every four months, counted from the first month', () => {
    const fourMonthly = expense({ everyMonths: 4, startMonth: '2026-01' });
    const due = Array.from({ length: 12 }, (_, i) => addMonthsTo('2026-01', i)).filter(
      (month) => expenseDueDate(fourMonthly, month) !== null,
    );
    expect(due).toEqual(['2026-01', '2026-05', '2026-09']);
  });

  it('a one-off expense only in its month', () => {
    const fridge = expense({ oneOff: true, startMonth: '2026-10', endMonth: '2026-10' });
    expect(expenseDueDate(fridge, '2026-09')).toBeNull();
    expect(expenseDueDate(fridge, '2026-10')).toBe('2026-10-08');
    expect(expenseDueDate(fridge, '2026-11')).toBeNull();
  });

  it('uses the last day of shorter months', () => {
    expect(expenseDueDate(expense({ dueDay: 31 }), '2026-02')).toBe('2026-02-28');
  });
});

describe('expenseActive', () => {
  it('only between the first and the last month', () => {
    const condominium = expense({ startMonth: '2026-03', endMonth: '2026-09' });
    expect(expenseActive(condominium, '2026-02')).toBe(false);
    expect(expenseActive(condominium, '2026-03')).toBe(true);
    expect(expenseActive(condominium, '2026-09')).toBe(true);
    expect(expenseActive(condominium, '2026-10')).toBe(false);
    expect(expenseActive(expense({ startMonth: '2026-03' }), '2030-01')).toBe(true);
  });
});

describe('amount changes', () => {
  it('a new amount from a month on; earlier months keep theirs', () => {
    const rent = withAmountFrom(expense({ amountCents: 65000 }), '2027-01', 67000);
    expect(expenseAmount(rent, '2026-12')).toBe(65000);
    expect(expenseAmount(rent, '2027-01')).toBe(67000);
    const again = withAmountFrom(rent, '2028-01', 69000);
    expect(expenseAmount(again, '2027-06')).toBe(67000);
    expect(expenseAmount(again, '2028-03')).toBe(69000);
    expect(monthSummary('2028-01', [], [again], []).totalCents).toBe(69000);
  });

  it('replaces the changes from that month on, and the base from the first month', () => {
    const rent = withAmountFrom(
      withAmountFrom(expense({ amountCents: 65000 }), '2027-01', 67000),
      '2026-06',
      66000,
    );
    expect(rent.amountChanges).toEqual([{ fromMonth: '2026-06', amountCents: 66000 }]);
    const fixed = withAmountFrom(rent, '2026-01', 60000);
    expect(fixed.amountCents).toBe(60000);
    expect(fixed.amountChanges).toBeUndefined();
  });
});

describe('monthSummary', () => {
  it('invoices by due date (else issue date), expenses, and what is paid', () => {
    const invoices = [
      invoice('a', '2026-09-23', 4999, '2026-10-08'),
      invoice('b', '2026-10-02', 3000),
      invoice('c', '2026-10-25', 2000, '2026-11-09'),
      invoice('nc', '2026-10-12', -500),
    ];
    const summary = monthSummary(
      '2026-10',
      invoices,
      [expense()],
      [paid(paymentId({ invoiceId: 'a' })), paid(paymentId({ expenseId: 'e1', month: '2026-09' }))],
    );
    expect(summary.items.map((item) => [item.paymentId, item.date, item.paidOn])).toEqual([
      ['invoice-b', '2026-10-02', undefined],
      ['expense-e1-2026-10', '2026-10-08', undefined],
      ['invoice-a', '2026-10-08', '2026-10-05'],
      ['invoice-nc', '2026-10-12', undefined],
    ]);
    expect(summary.items.find((item) => item.invoiceId === 'b')?.hasDueDate).toBe(false);
    expect(summary).toMatchObject({ totalCents: 72499, paidCents: 4999, toPayCents: 67500 });
  });
});

describe('sortMonthItems', () => {
  const item = (
    paymentId: string,
    kind: MonthItem['kind'],
    amountCents: number,
    paidOn?: string,
  ): MonthItem => ({
    paymentId,
    kind,
    date: `2026-10-0${paymentId}`,
    hasDueDate: true,
    amountCents,
    ...(paidOn ? { paidOn } : {}),
  });
  const items = [
    item('1', 'expense', 3000, '2026-10-01'),
    item('2', 'invoice', 5000, '2026-10-02'),
    item('3', 'forecast', 4000),
    item('4', 'invoice', 5000),
    item('5', 'expense', 1000),
  ];
  const ids = (order: MonthOrder) => sortMonthItems(items, order).map((entry) => entry.paymentId);

  it('keeps the list by date', () => {
    expect(ids('date')).toEqual(['1', '2', '3', '4', '5']);
  });

  it('by amount, highest first, and by date on a tie', () => {
    expect(ids('amount')).toEqual(['2', '4', '3', '1', '5']);
  });

  it('by type: invoices, expenses, forecasts, each by date', () => {
    expect(ids('type')).toEqual(['2', '4', '1', '5', '3']);
  });

  it('what is still to pay first, forecasts included', () => {
    expect(ids('unpaid')).toEqual(['3', '4', '5', '1', '2']);
  });

  it('does not change the list it gets', () => {
    sortMonthItems(items, 'amount');
    expect(items[0]?.paymentId).toBe('1');
  });
});

describe('expense added with its past months paid', () => {
  const rent = expense({
    id: 'rent',
    amountCents: 65000,
    dueDay: 8,
    startMonth: '2026-08',
    paidUntil: '2026-10-08',
  });
  const summary = (month: string, payments: Payment[] = []) =>
    monthSummary(month, [], [rent], payments, { today: '2026-10-30' });

  it('each past month is paid on its own due date', () => {
    expect(summary('2026-08').items[0]).toMatchObject({ paidOn: '2026-08-08', autoPaid: true });
    expect(summary('2026-09').paidCents).toBe(65000);
    expect(summary('2026-09').toPayCents).toBe(0);
  });

  it('what is due on that day or later stays to pay', () => {
    expect(summary('2026-10').items[0]?.paidOn).toBeUndefined();
    expect(summary('2026-11').toPayCents).toBe(65000);
  });

  it('a month the user unticked stays unpaid', () => {
    const id = paymentId({ expenseId: 'rent', month: '2026-09' });
    const unpaid: Payment = { ...META, id, expenseId: 'rent', month: '2026-09', unpaid: true };
    expect(summary('2026-09', [unpaid]).items[0]?.paidOn).toBeUndefined();
    expect(summary('2026-08', [unpaid]).items[0]?.paidOn).toBe('2026-08-08');
  });

  it('the user can mark it with another day', () => {
    const id = paymentId({ expenseId: 'rent', month: '2026-09' });
    const late: Payment = {
      ...META,
      id,
      expenseId: 'rent',
      month: '2026-09',
      paidOn: '2026-09-20',
    };
    expect(summary('2026-09', [late]).items[0]).toMatchObject({ paidOn: '2026-09-20' });
    expect(summary('2026-09', [late]).items[0]?.autoPaid).toBeUndefined();
  });

  it('without it, past months stay to pay', () => {
    const plain = expense({ amountCents: 65000, startMonth: '2026-08' });
    const month = monthSummary('2026-09', [], [plain], [], { today: '2026-10-30' });
    expect(month.toPayCents).toBe(65000);
  });
});

describe('expense paid by direct debit', () => {
  const rent = expense({ id: 'rent', dueDay: 8, startMonth: '2026-08', directDebit: true });
  const summary = (month: string, payments: Payment[] = []) =>
    monthSummary(month, [], [rent], payments, { today: '2026-10-08' });

  it('counts as paid from its due day on', () => {
    expect(summary('2026-10').items[0]).toMatchObject({
      paidOn: '2026-10-08',
      autoPaid: true,
      debitDate: '2026-10-08',
    });
    expect(summary('2026-09').paidCents).toBe(65000);
  });

  it('a month not due yet stays to pay', () => {
    expect(summary('2026-11').items[0]?.paidOn).toBeUndefined();
    expect(summary('2026-11').toPayCents).toBe(65000);
  });

  it('unticked, the debit failed: it stays unpaid', () => {
    const [item] = summary('2026-10').items;
    expect(item && uncheckAction(item)).toBe('unpaid');
    const id = paymentId({ expenseId: 'rent', month: '2026-10' });
    const failed: Payment = { ...META, id, expenseId: 'rent', month: '2026-10', unpaid: true };
    expect(summary('2026-10', [failed]).items[0]?.paidOn).toBeUndefined();
  });

  it('without it, the due day passes and it stays to pay', () => {
    const plain = expense({ id: 'rent', dueDay: 8, startMonth: '2026-08' });
    const month = monthSummary('2026-10', [], [plain], [], { today: '2026-10-30' });
    expect(month.items[0]?.paidOn).toBeUndefined();
    expect(month.items[0]?.debitDate).toBeUndefined();
  });
});

describe('direct debit', () => {
  const debited = {
    ...invoice('d', '2026-10-01', 5051, '2026-10-20'),
    directDebitDate: '2026-10-23',
  };

  it('the debit date printed on the invoice, else the due date on a contract marked by the user', () => {
    expect(debitDateOf(debited)).toBe('2026-10-23');
    expect(debitDateOf(invoice('x', '2026-10-01', 100, '2026-10-20'))).toBeUndefined();
    expect(debitDateOf(invoice('x', '2026-10-01', 100, '2026-10-20'), { directDebit: true })).toBe(
      '2026-10-20',
    );
  });

  it('paid automatically from the debit day, unless the user said it failed', () => {
    expect(invoicePaid(undefined, '2026-10-23', '2026-10-22')).toBeNull();
    expect(invoicePaid(undefined, '2026-10-23', '2026-10-23')).toEqual({
      paidOn: '2026-10-23',
      auto: true,
    });
    expect(invoicePaid({ unpaid: true }, '2026-10-23', '2026-10-30')).toBeNull();
    expect(invoicePaid({ paidOn: '2026-10-21' }, '2026-10-23', '2026-10-30')).toEqual({
      paidOn: '2026-10-21',
      auto: false,
    });
  });

  it('unticking says the debit failed only for a mark the app made', () => {
    expect(uncheckAction({ autoPaid: true })).toBe('unpaid');
    // The user's own mark is removed; the direct debit marks it again.
    expect(uncheckAction({})).toBe('remove');
    const summary = monthSummary('2026-10', [debited], [], [], { today: '2026-10-30' });
    expect(summary.items[0]).toMatchObject({ paidOn: '2026-10-23', autoPaid: true });
  });

  it('shows on the month of the debit, paid once it has passed', () => {
    const before = monthSummary('2026-10', [debited], [], [], { today: '2026-10-22' });
    expect(before.items[0]).toMatchObject({ date: '2026-10-23', debitDate: '2026-10-23' });
    expect(before.items[0]?.paidOn).toBeUndefined();
    const after = monthSummary('2026-10', [debited], [], [], { today: '2026-10-24' });
    expect(after.items[0]).toMatchObject({ paidOn: '2026-10-23', autoPaid: true });
    expect(after.paidCents).toBe(5051);
  });
});

describe('Via Verde statement (Extrato/Recibo, contract by usage)', () => {
  const contract: Contract = {
    ...META,
    id: 'vv',
    providerId: 'p1',
    sector: 'transport',
    label: 'Via Verde',
    active: true,
    usageBased: true,
    createdAt: META.updatedAt,
  };
  const other: Contract = { ...contract, id: 'c1', label: 'Casa', usageBased: false };
  const toll = (id: string, totalCents: number, issueDate = '2026-05-31'): Invoice => ({
    ...invoice(id, issueDate, totalCents),
    contractId: 'vv',
  });
  const statement = [toll('a', 720), toll('b', 149), toll('c', 55)];

  it('is paid on its issue date: it is a receipt', () => {
    const summary = monthSummary('2026-05', statement, [], [], {
      today: '2026-11-06',
      contracts: [contract],
    });
    expect(summary.items.map((item) => item.paidOn)).toEqual([
      '2026-05-31',
      '2026-05-31',
      '2026-05-31',
    ]);
    expect(summary.items.every((item) => item.autoPaid)).toBe(true);
    expect(summary.paidCents).toBe(924);
    // Unticking says it was not paid after all.
    expect(uncheckAction(summary.items[0]!)).toBe('unpaid');
    const unpaid = monthSummary(
      '2026-05',
      statement,
      [],
      [{ ...META, id: 'invoice-a', unpaid: true }],
      {
        today: '2026-11-06',
        contracts: [contract],
      },
    );
    expect(unpaid.items.find((item) => item.invoiceId === 'a')?.paidOn).toBeUndefined();
  });

  it('ticked by hand before (as paid today) still counts as paid on its issue date', () => {
    const summary = monthSummary('2026-05', statement, [], [paid('invoice-a', '2026-11-06')], {
      today: '2026-11-06',
      contracts: [contract],
    });
    expect(summary.items.find((item) => item.invoiceId === 'a')).toMatchObject({
      paidOn: '2026-05-31',
      autoPaid: true,
    });
  });

  it('other invoices without a due date are not paid by themselves', () => {
    const summary = monthSummary('2026-05', [invoice('x', '2026-05-31', 100)], [], [], {
      today: '2026-11-06',
      contracts: [other],
    });
    expect(summary.items[0]?.paidOn).toBeUndefined();
  });

  it('the invoices of one statement make one line, with their total', () => {
    const invoices = [...statement, toll('d', 300, '2026-05-15'), invoice('x', '2026-05-31', 100)];
    const summary = monthSummary('2026-05', invoices, [], [], {
      today: '2026-11-06',
      contracts: [contract, other],
    });
    const lines = groupStatements(summary.items, invoices, [contract, other]);
    const group = lines.find((line) => line.parts);
    expect(group).toMatchObject({
      kind: 'invoice',
      contractId: 'vv',
      date: '2026-05-31',
      amountCents: 924,
      paidOn: '2026-05-31',
      autoPaid: true,
    });
    expect(group?.parts?.map((part) => part.invoiceId)).toEqual(['a', 'b', 'c']);
    // An invoice alone on its day and the other contracts stay as they are.
    expect(lines).toHaveLength(3);
    // Same total for the month.
    expect(lines.reduce((sum, line) => sum + line.amountCents, 0)).toBe(summary.totalCents);
  });

  it('a statement is paid only when all of its invoices are', () => {
    const summary = monthSummary(
      '2026-05',
      statement,
      [],
      [{ ...META, id: 'invoice-b', unpaid: true }],
      {
        today: '2026-11-06',
        contracts: [contract],
      },
    );
    const [group] = groupStatements(summary.items, statement, [contract]);
    expect(group?.paidOn).toBeUndefined();
    expect(group?.parts).toHaveLength(3);
  });
});

describe('one-off expenses in the month', () => {
  const base = {
    ...META,
    amountCents: 4999,
    category: 'home' as const,
    description: '',
    source: 'manual' as const,
    createdAt: META.updatedAt,
  };

  it('counts a purchase as paid on its day and one still to pay as due', () => {
    const summary = monthSummary('2026-11', [], [], [], {
      transactions: [
        { ...base, id: 'fuel', date: '2026-11-03' },
        { ...base, id: 'works', date: '2026-11-20', amountCents: 80000, toPay: true },
        { ...base, id: 'october', date: '2026-10-30' },
      ],
    });
    expect(summary.items.map((item) => [item.transactionId, item.paidOn])).toEqual([
      ['fuel', '2026-11-03'],
      ['works', undefined],
    ]);
    expect(summary.toPayCents).toBe(80000);
    expect(summary.items[1]).toMatchObject({ kind: 'transaction', hasDueDate: true });
  });

  it('is ticked as paid today and unticked back to still to pay', () => {
    const works = { date: '2026-11-20', toPay: true as const };
    expect(withTransactionPaid(works, true, '2026-11-25')).toEqual({
      date: '2026-11-20',
      paidOn: '2026-11-25',
    });
    expect(withTransactionPaid({ date: '2026-11-20' }, true, '2026-11-20')).toEqual({
      date: '2026-11-20',
    });
    expect(withTransactionPaid({ date: '2026-11-20', paidOn: '2026-11-25' }, false, 'x')).toEqual({
      date: '2026-11-20',
      toPay: true,
    });
    expect(transactionPaidOn({ date: '2026-11-20', paidOn: '2026-11-25' })).toBe('2026-11-25');
    expect(transactionPaidOn({ date: '2026-11-20', toPay: true })).toBeNull();
  });

  it('leaves out a receipt that was later added as an invoice', () => {
    const kept = countedTransactions(
      [{ id: 'a', docKey: 'k1' }, { id: 'b', docKey: 'k2' }, { id: 'c' }],
      [{ docKey: 'k1' }],
    );
    expect(kept.map((entry) => entry.id)).toEqual(['b', 'c']);
  });

  it('sorts purchases after the recurring expenses and before the forecasts', () => {
    const items: MonthItem[] = (['forecast', 'transaction', 'invoice'] as const).map(
      (kind, index) => ({
        kind,
        paymentId: String(index),
        date: '',
        hasDueDate: false,
        amountCents: 1,
      }),
    );
    expect(sortMonthItems(items, 'type').map((item) => item.kind)).toEqual([
      'invoice',
      'transaction',
      'forecast',
    ]);
  });
});
