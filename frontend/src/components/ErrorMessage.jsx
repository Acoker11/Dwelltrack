// An error box. Pass onRetry to show a "Try again" button (used when a page failed to load).
// role="alert" makes screen readers read the message out as soon as it appears.
// The text is ink (15.75:1 on the pink background); red is on the border and the "!" icon,
// and the words say what went wrong, so color is never the only clue.
export default function ErrorMessage({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-card border-2 border-danger bg-danger-bg p-4 font-body text-body text-ink">
      <div className="flex items-start gap-3">
        {/* aria-hidden: the icon is decoration; screen readers read only the message. */}
        <span
          aria-hidden="true"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-danger font-bold text-danger"
        >
          !
        </span>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 inline-flex min-h-11 items-center text-primary underline underline-offset-4"
        >
          Try again
        </button>
      )}
    </div>
  )
}
