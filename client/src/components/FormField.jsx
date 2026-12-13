/** Label + input + inline error, so every form shows validation the same way. */
export default function FormField({ label, error, id, children, ...inputProps }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children ?? <input id={id} aria-invalid={Boolean(error)} {...inputProps} />}
      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  );
}
