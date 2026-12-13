import { formatMoney, monthLabel } from '../utils/format.js';

/** Month total plus a simple horizontal bar per category (plain CSS, no chart library). */
export default function SummaryPanel({ month, summary }) {
  const max = Math.max(...(summary?.byCategory.map((c) => c.total) ?? [0]), 1);
  return (
    <section className="card">
      <div className="summary-head">
        <div>
          <p className="muted small">{monthLabel(month)}</p>
          <p className="total">{formatMoney(summary?.total ?? 0)}</p>
        </div>
        <p className="muted small">{summary?.count ?? 0} expense(s)</p>
      </div>
      {summary?.byCategory.length ? (
        <ul className="bars">
          {summary.byCategory.map((c) => (
            <li key={c.category}>
              <div className="bar-label">
                <span>{c.category}</span>
                <span>{formatMoney(c.total)}</span>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${(c.total / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">No spending recorded this month.</p>
      )}
    </section>
  );
}
