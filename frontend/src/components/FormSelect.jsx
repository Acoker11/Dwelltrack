// A labelled dropdown with its error message underneath. Styled to match FormField.
//   options: [{ value, label }]  placeholder: text for the empty first choice
// The label is visible text above the select. The select is at least 44px tall (min-h-11) with a
// strong 2px border (5.33:1 on white). An error turns the border red AND shows the error words
// (8.31:1), so color is never the only clue. A disabled select gets a gray fill, a DASHED
// border and the word "Locked" next to its label, and its text stays dark ink (15.65:1 on the fill).
export default function FormSelect({ label, error, options, placeholder, ...selectProps }) {
  return (
    <label className="block">
      <span className="text-ink">{label}</span>
      {selectProps.disabled && (
        <span className="ml-2 rounded-card border-2 border-line bg-neutral-bg px-2 text-small text-ink">Locked</span>
      )}
      <select
        {...selectProps}
        className={`mt-1 block min-h-11 w-full rounded-card border-2 bg-surface px-3 py-2 text-ink disabled:cursor-not-allowed disabled:border-dashed disabled:bg-neutral-bg ${
          error ? 'border-danger' : 'border-line'
        }`}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <span className="mt-1 block text-small text-danger">{error}</span>}
    </label>
  )
}
