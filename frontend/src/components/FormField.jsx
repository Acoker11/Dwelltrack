// One labelled input with its error message underneath.
// The label is visible text above the input. The input is at least 44px tall (min-h-11) with a
// strong 2px border (5.33:1 on white). An error turns the border red AND shows the error words
// (8.31:1), so color is never the only clue. Placeholder text is ink-muted (8.86:1), not light gray.
// A disabled (locked) input gets a gray fill and a DASHED border, and the word "Locked" appears
// next to the label, so it doesn't rely on color or border style alone. FormSelect and
// FormTextarea do exactly the same, so every locked field looks identical.
export default function FormField({ label, error, ...inputProps }) {
  return (
    <label className="block">
      <span className="text-ink">{label}</span>
      {inputProps.disabled && (
        <span className="ml-2 rounded-card border-2 border-line bg-neutral-bg px-2 text-small text-ink">Locked</span>
      )}
      <input
        {...inputProps}
        className={`mt-1 block min-h-11 w-full rounded-card border-2 bg-surface px-3 py-2 text-ink placeholder:text-ink-muted disabled:cursor-not-allowed disabled:border-dashed disabled:bg-neutral-bg ${
          error ? 'border-danger' : 'border-line'
        }`}
      />
      {error && <span className="mt-1 block text-small text-danger">{error}</span>}
    </label>
  )
}
