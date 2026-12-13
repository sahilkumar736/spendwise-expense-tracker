import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';

const PAGE_SIZE = 10;

export function useExpenses(filters, page) {
  const [categories, setCategories] = useState([]);
  const [list, setList] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.categories().then(setCategories).catch((e) => setError(e.message));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [expenses, totals] = await Promise.all([
        api.listExpenses({ ...filters, page, limit: PAGE_SIZE }),
        api.summary(filters.month),
      ]);
      setList(expenses);
      setSummary(totals);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  return { categories, list, summary, loading, error, setError, load };
}
