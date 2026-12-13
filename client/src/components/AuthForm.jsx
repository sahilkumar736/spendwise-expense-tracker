import { useState } from 'react';
import { Link } from 'react-router-dom';
import FormField from './FormField.jsx';

/**
 * Shared login/register form. Does light client-side checks for fast feedback;
 * the server is still the source of truth and its field errors are shown too.
 */
export default function AuthForm({ mode, onSubmit }) {
  const isRegister = mode === 'register';
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));

  const clientValidate = () => {
    const errs = {};
    if (isRegister && values.name.trim().length < 2) errs.name = 'Name must be at least 2 characters';
    if (!/^\S+@\S+\.\S+$/.test(values.email)) errs.email = 'Enter a valid email address';
    if (isRegister && values.password.length < 8) errs.password = 'Password must be at least 8 characters';
    if (!values.password) errs.password = 'Password is required';
    return errs;
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const errs = clientValidate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      const { name, ...creds } = values;
      await onSubmit(isRegister ? { name, ...creds } : creds);
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.details?.length ? 'Please fix the highlighted fields.' : err.message);
      setSubmitting(false);
    }
  };

  return (
    <form className="card auth-card" onSubmit={submit} noValidate>
      <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
      <p className="muted">Track where your money goes, month by month.</p>
      {formError && <div className="alert">{formError}</div>}
      {isRegister && (
        <FormField id="name" name="name" label="Name" value={values.name} onChange={change} error={errors.name} autoComplete="name" />
      )}
      <FormField id="email" name="email" type="email" label="Email" value={values.email} onChange={change} error={errors.email} autoComplete="email" />
      <FormField
        id="password" name="password" type="password" label="Password" value={values.password} onChange={change} error={errors.password}
        autoComplete={isRegister ? 'new-password' : 'current-password'}
      />
      <button className="btn btn-primary btn-block" disabled={submitting}>
        {submitting ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
      </button>
      <p className="muted small center">
        {isRegister ? (
          <>Already have an account? <Link to="/login">Log in</Link></>
        ) : (
          <>New here? <Link to="/register">Create an account</Link></>
        )}
      </p>
    </form>
  );
}
