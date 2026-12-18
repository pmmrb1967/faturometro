import { useState } from 'react';
import comEscolhaData from '../../data/comescolha.json';
import { checkIsStale, comEscolhaConfigSchema } from '../../domain/comescolha';
import { t } from '../../i18n/pt-PT';
import { formatIsoDate } from '../../lib/dates';
import { isAdmin } from '../../sync/admin-link';
import { today } from '../alerts/refresh';
import { useSession } from '../auth/session-context';
import { SettingsBlock } from './SettingsBlock';

export const COMESCOLHA_ANCHOR = 'comescolha';

const copy = t.comEscolhaCheck;
const TASK = 'Faturometro COM.escolha';
const COMMAND = `Start-ScheduledTask -TaskName "${TASK}"`;
const LOG = String.raw`%LOCALAPPDATA%\faturometro-comescolha\check.log`;

/**
 * Administrator only: where and when the weekly COM.escolha check runs (the
 * maintainer's PC), when it last passed, and the command to run it now.
 */
export function ComEscolhaCard() {
  const { session } = useSession();
  const [copied, setCopied] = useState(false);
  if (!session || !isAdmin(session.profile)) return null;

  const config = comEscolhaConfigSchema.safeParse(comEscolhaData);
  const checkedAt = config.success ? config.data.checkedAt : undefined;
  const late = !checkedAt || checkIsStale(checkedAt, today());
  const date = checkedAt ? formatIsoDate(checkedAt) : '—';

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(COMMAND);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <SettingsBlock
      id={COMESCOLHA_ANCHOR}
      title={copy.title}
      status={late ? copy.late(date) : copy.ok(date)}
      attention={late}
    >
      <p className="muted">{copy.intro}</p>
      <dl className="comescolha-facts">
        <dt>{copy.whereLabel}</dt>
        <dd>{copy.where}</dd>
        <dt>{copy.lastLabel}</dt>
        <dd>{date}</dd>
        <dt>{copy.runLabel}</dt>
        <dd>
          <p>{copy.run}</p>
          <p>
            <code>{COMMAND}</code>
          </p>
          <p className="comescolha-copy">
            <button
              type="button"
              className="action-secondary action-compact"
              onClick={() => void copyCommand()}
            >
              {copy.copy}
            </button>
            {copied && (
              <span className="muted" role="status">
                {copy.copied}
              </span>
            )}
          </p>
          <p className="muted">{copy.after}</p>
        </dd>
        <dt>{copy.logLabel}</dt>
        <dd>
          <code>{LOG}</code>
        </dd>
      </dl>
    </SettingsBlock>
  );
}
