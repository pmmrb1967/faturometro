import { MonthCards } from './MonthCards';
import { YearCards } from './YearCards';

/** Início's summary cards: the month, what is still to pay, the last 12 months by type and month. */
export function HomeCards() {
  return (
    <div className="home-cards">
      <MonthCards />
      <YearCards />
    </div>
  );
}
