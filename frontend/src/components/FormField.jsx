// One labelled input with its error message underneath.
// The label is visible text above the input. The input is at least 44px tall (min-h-11) with a
// strong 2px border (5.33:1 on white). An error turns the border red AND shows the error words
// (8.31:1), so color is never the only clue. Placeholder text is ink-muted (8.86:1), not light gray.
export default function FormField({ label, error, ...inputProps }) {
  return (
    <label className="block">
      <span className="text-ink">{label}</span>
      <input
        {...inputProps}
        className={`mt-1 block min-h-11 w-full rounded-card border-2 bg-surface px-3 py-2 text-ink placeholder:text-ink-muted ${
          error ? 'border-danger' : 'border-line'
        }`}
      />
      {error && <span className="mt-1 block text-small text-danger">{error}</span>}
    </label>
  )
}
