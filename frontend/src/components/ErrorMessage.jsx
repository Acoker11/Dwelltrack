// A red banner. Pass onRetry to show a "Try again" button (used when a page failed to load).
export default function ErrorMessage({ message, onRetry }) {
  return (
    <div className="rounded bg-red-100 p-3 text-sm text-red-700">
      <p>{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-2 font-medium underline">
          Try again
        </button>
      )}
    </div>
  )
}
