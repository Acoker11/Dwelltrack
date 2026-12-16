// A labelled dropdown with its error message underneath. Styled to match FormField.
//   options: [{ value, label }]  placeholder: text for the empty first choice
export default function FormSelect({ label, error, options, placeholder, ...selectProps }) {
  return (
    <label className="block flex-1">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <select
        {...selectProps}
        className={`mt-1 block w-full rounded border bg-white px-3 py-2 ${
          error ? 'border-red-500' : 'border-gray-300'
        }`}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </label>
  )
}
