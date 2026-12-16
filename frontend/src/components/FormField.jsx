// One labelled input with its error message underneath.
export default function FormField({ label, error, ...inputProps }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <input
        {...inputProps}
        className={`mt-1 block w-full rounded border px-3 py-2 ${
          error ? 'border-red-500' : 'border-gray-300'
        }`}
      />
      {error && <span className="text-sm text-red-600">{error}</span>}
    </label>
  )
}
