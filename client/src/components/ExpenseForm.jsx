import { useState } from 'react';
import FormField from './FormField.jsx';
import { today } from '../utils/format.js';

const empty = () => ({ title: '', amount: '', category: 'Food', date: today(), note: '' });

const fromExpense = (e) => ({
  title: e.title,
  amount: String(e.amount),
  category: e.category,
  date: e.date.slice(0, 10),
  note: e.note ?? '',
});

/**
 * Add a new expense, or edit `editing` when one is passed in.
 * The parent gives this a `key` per expense, so switching what is being edited
 * remounts the form with fresh state instead of syncing state in an effect.
 */
export default function ExpenseForm({ categories, editing, onSave, onCancel }) {
  const [values, setValues] = useState(() => (editing ? fromExpense(editing) : empty()));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!values.title.trim()) errs.title = 'Title is required';
    if (!(Number(values.amount) > 0)) errs.amount = 'Amount must be greater than 0';
    if (!values.date) errs.date = 'Enter a valid date';
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      await onSave({ ...values, amount: Number(values.amount) });
      if (!editing) setValues(empty());
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.details?.length ? 'Please fix the highlighted fields.' : err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>{editing ? 'Edit expense' : 'Add expense'}</h2>
      {formError && <div className="alert">{formError}</div>}
      <FormField id="title" name="title" label="Title" value={values.title} onChange={change} error={errors.title} placeholder="e.g. Groceries" maxLength={100} />
      <div className="row">
        <FormField id="amount" name="amount" type="number" step="0.01" min="0.01" label="Amount (₹)" value={values.amount} onChange={change} error={errors.amount} />
        <FormField id="date" name="date" type="date" label="Date" value={values.date} onChange={change} error={errors.date} max={today()} />
      </div>
      <FormField id="category" label="Category" error={errors.category}>
        <select id="category" name="category" value={values.category} onChange={change}>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </FormField>
      <FormField id="note" label="Note (optional)" error={errors.note}>
        <textarea id="note" name="note" rows={2} value={values.note} onChange={change} maxLength={500} />
      </FormField>
      <div className="actions">
        <button className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Add expense'}
        </button>
        {editing && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
