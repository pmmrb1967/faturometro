import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRepositories, type Repositories } from '../../db/repositories';
import { ProfileDb } from '../../db/schema';
import { createAccountKeys } from '../../lib/crypto';
import { dismissAlert, refreshAlerts } from './refresh';

let db: ProfileDb;
let repos: Repositories;

beforeEach(async () => {
  db = new ProfileDb(crypto.randomUUID());
  repos = createRepositories(db, (await createAccountKeys('x', 1_000)).masterKey);
  await repos.contracts.put({
    id: 'c1',
    providerId: 'p1',
    sector: 'telecom',
    label: 'Internet',
    loyaltyEndDate: '2026-08-01',
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  });
});

afterEach(async () => {
  await db.delete();
});

const visible = async () => (await repos.alerts.list()).filter((alert) => !alert.dismissedAt);

describe('refreshAlerts', () => {
  it('stores alerts with a Portuguese message', async () => {
    await refreshAlerts(repos, '2026-07-05');
    const [alert] = await visible();
    expect(alert).toMatchObject({ kind: 'loyalty_ending', contractId: 'c1' });
    expect(alert?.message).toBe(
      'Internet: a fidelização termina a 01-08-2026 (daqui a 27 dias). Bom momento para comparar ou renegociar.',
    );
  });

  it('keeps dismissed alerts dismissed, but alerts again at the next threshold', async () => {
    await refreshAlerts(repos, '2026-07-05');
    const [alert] = await visible();
    await dismissAlert(repos, alert!.id);
    await refreshAlerts(repos, '2026-07-06');
    expect(await visible()).toEqual([]);

    await refreshAlerts(repos, '2026-07-28');
    expect((await visible())[0]?.data).toMatchObject({ threshold: 7 });
  });

  it('does not rewrite an unchanged alert (so it is not synced again)', async () => {
    await refreshAlerts(repos, '2026-07-05');
    const [alert] = await visible();
    const before = await repos.alerts.updatedAtOf(alert!.id);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await refreshAlerts(repos, '2026-07-05');
    expect(await repos.alerts.updatedAtOf(alert!.id)).toBe(before);
  });

  it('removes alerts that are no longer true', async () => {
    await refreshAlerts(repos, '2026-07-05');
    const contract = await repos.contracts.get('c1');
    const withoutLoyalty = { ...contract! };
    delete withoutLoyalty.loyaltyEndDate;
    await repos.contracts.put(withoutLoyalty);
    await refreshAlerts(repos, '2026-07-05');
    expect(await visible()).toEqual([]);
  });
});

describe('invoice audit message', () => {
  it('lists what changed', async () => {
    const { alertMessage } = await import('./refresh');
    expect(
      alertMessage(
        {
          kind: 'invoice_audit',
          data: { issueDate: '2026-10-01', kinds: ['discount_ended', 'new_charge'] },
        },
        { label: 'Internet' } as never,
      ),
    ).toBe(
      'Internet: na fatura de 01-10-2026, deixou de aparecer um desconto, há uma cobrança nova. Vê o detalhe na página do contrato.',
    );
  });
});

describe('E-Redes messages', () => {
  it('says what was billed and what was recorded', async () => {
    const { alertMessage } = await import('./refresh');
    expect(
      alertMessage(
        {
          kind: 'eredes_mismatch',
          data: { issueDate: '2026-11-12', billedKwh: 1412, eredesKwh: 298 },
        },
        { label: 'Luz' } as never,
      ),
    ).toBe(
      'Luz: a fatura de 12-11-2026 cobrou 1412 kWh com leitura estimada, mas a E-Redes registou 298 kWh no mesmo período. Podes reclamar.',
    );
  });

  it('2027: the daily and weekly texts, with the kWh when known', async () => {
    const { alertMessage } = await import('./refresh');
    const luz = { label: 'Luz' } as never;
    expect(
      alertMessage(
        { kind: 'periods_2027', data: { cycleType: 'daily', kwhLeavingEmpty: 183 } },
        luz,
      ),
    ).toBe(
      'Luz: no 2.º semestre de 2027 a E-Redes muda os horários do teu contador e o vazio passa a ser das 22:30 às 08:30. Se programas máquinas para as 22:00, muda-as para depois das 22:30. Com o teu consumo, cerca de 183 kWh por ano deixariam de ser vazio.',
    );
    expect(alertMessage({ kind: 'periods_2027', data: { cycleType: 'weekly' } }, luz)).toContain(
      'nos dias úteis o vazio passa a ser das 00:30 às 07:30',
    );
  });
});
