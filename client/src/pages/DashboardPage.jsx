import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import ExpenseForm from '../components/ExpenseForm.jsx';
import ExpenseList from '../components/ExpenseList.jsx';
import SummaryPanel from '../components/SummaryPanel.jsx';
import { useExpenses } from '../hooks/useExpenses.js';
import { currentMonth } from '../utils/format.js';

export default function DashboardPage() {
  const [filters, setFilters] = useState({ month: currentMonth(), category: '', q: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const { categories, list, summary, loading, error, setError, load } = useExpenses(filters, page);

  // Debounce the search box so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.q === search ? f : { ...f, q: search }));
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const setFilter = (name) => (e) => {
    const { value } = e.target;
    if (name === 'month' && !value) return; // the month picker's "clear" button would leave no month
    setFilters((f) => ({ ...f, [name]: value }));
    setPage(1);
  };

  const save = async (values) => {
    if (editing) {
      await api.updateExpense(editing._id, values);
      setEditing(null);
    } else {
      await api.createExpense(values);
    }
    await load();
  };

  const remove = async (expense) => {
    if (!window.confirm(`Delete "${expense.title}"?`)) return;
    try {
      await api.deleteExpense(expense._id);
      if (editing?._id === expense._id) setEditing(null);
      // If we deleted the last item on a page, step back a page.
      if (list.items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="dashboard">
      <aside className="side">
        <SummaryPanel month={filters.month} summary={summary} />
        {categories.length > 0 && (
          <ExpenseForm key={editing?._id ?? 'new'} categories={categories} editing={editing} onSave={save} onCancel={() => setEditing(null)} />
        )}
      </aside>

      <section className="card main">
        <div className="filters">
          <input type="month" aria-label="Month" value={filters.month} onChange={setFilter('month')} required />
          <select aria-label="Category" value={filters.category} onChange={setFilter('category')}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input type="search" aria-label="Search" placeholder="Search titles…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {error && <div className="alert">{error} <button className="btn btn-ghost btn-sm" onClick={load}>Retry</button></div>}
        <ExpenseList data={list} loading={loading} onEdit={setEditing} onDelete={remove} onPage={setPage} />
      </section>
    </div>
  );
}
