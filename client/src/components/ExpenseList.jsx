import { formatDate, formatMoney } from '../utils/format.js';

export default function ExpenseList({ data, loading, onEdit, onDelete, onPage }) {
  if (loading && !data) return <p className="muted">Loading expenses…</p>;
  if (!data?.items.length) return <p className="muted empty">No expenses match these filters.</p>;

  return (
    <>
      <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Date</th><th>Title</th><th>Category</th><th className="num">Amount</th><th />
          </tr>
        </thead>
        <tbody>
          {data.items.map((e) => (
            <tr key={e._id}>
              <td>{formatDate(e.date)}</td>
              <td>
                {e.title}
                {e.note && <div className="muted small">{e.note}</div>}
              </td>
              <td><span className="tag">{e.category}</span></td>
              <td className="num">{formatMoney(e.amount)}</td>
              <td>
                <div className="row-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => onEdit(e)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(e)}>Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {data.totalPages > 1 && (
        <div className="pager">
          <button className="btn btn-ghost btn-sm" disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button>
          <span className="muted small">Page {data.page} of {data.totalPages}</span>
          <button className="btn btn-ghost btn-sm" disabled={data.page >= data.totalPages} onClick={() => onPage(data.page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}
