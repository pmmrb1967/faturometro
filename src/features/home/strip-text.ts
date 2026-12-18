import type { StripItem, stripState } from '../../domain/alert-level';
import { t } from '../../i18n/pt-PT';

const copy = t.home.alerts;

/**
 * The strip's words: the count of the most pressing level, the alert shown,
 * the line of the phone bar (which has no count, so it says all is well), and
 * the phone bar's spoken name.
 */
export function stripText(
  state: ReturnType<typeof stripState>,
  current: StripItem | undefined,
): { summary: string; message: string; compact: string; label: string } {
  const summary =
    state.level === 'urgent'
      ? copy.urgent(state.counts.urgent)
      : state.level === 'attention'
        ? copy.attention(state.counts.attention)
        : copy.ok;
  const message = current
    ? current.message
    : state.counts.info > 0
      ? copy.okInfo(state.counts.info)
      : '';
  // The phone bar's name: "2 urgentes, <alert>", without a doubled full stop before "Abrir a lista".
  const label = message ? `${summary}, ${message.replace(/\.\s*$/, '')}` : summary;
  return { summary, message, compact: message || copy.ok, label };
}
