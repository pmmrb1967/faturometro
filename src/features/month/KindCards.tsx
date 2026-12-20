import type { ReactNode } from 'react';
import { t } from '../../i18n/pt-PT';
import { formatCents, type Cents } from '../../lib/money';

const copy = t.month.cards;

export type CardKind = 'income' | 'invoice' | 'expenses' | 'oneOff';

export interface KindCard {
  kind: CardKind;
  title: string;
  totalCents: Cents;
  count: string;
  /** The block it opens, below on the page. */
  target: string;
  /** The buttons to add one (none when the profile only reads). */
  actions: ReactNode;
}

/**
 * The month by kind, at the top of "Este mês": income and the three kinds of
 * expense, each with its total and the buttons to add one. The name and total
 * open the block of that kind below.
 */
export function KindCards({
  cards,
  onOpen,
}: {
  cards: readonly KindCard[];
  onOpen: (target: string) => void;
}) {
  return (
    <ul className="month-cards" aria-label={copy.label}>
      {cards.map((card) => (
        <li key={card.kind} className={`month-card month-card-${card.kind}`}>
          <a
            className="month-card-open"
            href={`#${card.target}`}
            onClick={(event) => {
              event.preventDefault();
              onOpen(card.target);
            }}
          >
            <span className="month-card-title">{card.title}</span>
            <span className="month-card-total">{formatCents(card.totalCents)}</span>
            <span className="month-card-count">{card.count}</span>
          </a>
          {card.actions && <div className="month-card-actions">{card.actions}</div>}
        </li>
      ))}
    </ul>
  );
}
