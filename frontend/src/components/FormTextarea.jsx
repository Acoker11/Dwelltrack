// A labelled multi-line box with its error message underneath. Styled to match FormField.
// Same rules as FormField: visible label, 44px minimum height, strong 2px border, red border PLUS
// red words on error, ink-muted placeholder. A disabled box gets a gray fill, a DASHED border and
// the word "Locked" next to its label, and its text stays dark ink (15.65:1 on the fill).
export default function FormTextarea({ label, error, ...textareaProps }) {
  return (
    <label className="block">
      <span className="text-ink">{label}</span>
      {textareaProps.disabled && (
        <span className="ml-2 rounded-card border-2 border-line bg-neutral-bg px-2 text-small text-ink">Locked</span>
      )}
      <textarea
        rows="4"
        {...textareaProps}
        className={`mt-1 block min-h-11 w-full rounded-card border-2 bg-surface px-3 py-2 text-ink placeholder:text-ink-muted disabled:cursor-not-allowed disabled:border-dashed disabled:bg-neutral-bg ${
          error ? 'border-danger' : 'border-line'
        }`}
      />
      {error && <span className="mt-1 block text-small text-danger">{error}</span>}
    </label>
  )
}
