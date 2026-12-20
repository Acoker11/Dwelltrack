import { useState } from 'react'
import client from '../api/client'
import { parseError } from '../api/errors'
import { formatDate } from '../format'
import { STATUSES } from '../labels'

// Badge colors for the restyled landlord page (the tenant page still uses PRIORITY_STYLES in labels.js).
// The badge always shows the priority word, and has a border so its shape doesn't depend on color.
const PRIORITY_BADGE = {
  low: 'border-line bg-neutral-bg text-ink',
  medium: 'border-warning bg-warning-bg text-warning',
  urgent: 'border-danger bg-danger-bg text-danger',
}

// One maintenance request with the landlord's status dropdown.
// onUpdated(updatedRequest) lets the page swap this request's data after a successful save.
export default function RequestRow({ request, onUpdated }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleChange(event) {
    setSaving(true)
    setError('')
    try {
      // Only `status` is sent: the API gives landlords 403 if they send any other field.
      const response = await client.patch(`/api/maintenance-requests/${request.id}/`, {
        status: event.target.value,
      })
      onUpdated(response.data)
    } catch (err) {
      // The dropdown is controlled by request.status, which didn't change, so it snaps back.
      setError(parseError(err).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="rounded-card border border-line-subtle bg-surface p-card shadow-card">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-bold break-words">{request.subject}</p>
        <span className={`shrink-0 rounded-card border-2 px-2 text-small ${PRIORITY_BADGE[request.priority]}`}>
          {request.priority}
        </span>
      </div>
      <p className="mt-1 text-small text-ink-muted">Submitted {formatDate(request.submit_time)}</p>
      <select
        value={request.status}
        onChange={handleChange}
        disabled={saving}
        aria-label={`Status of ${request.subject}`}
        className="mt-3 min-h-11 w-full rounded-card border-2 border-line bg-surface px-3 py-2 text-ink disabled:cursor-not-allowed disabled:bg-neutral-bg disabled:text-ink-muted"
      >
        {STATUSES.map((status) => (
          <option key={status.value} value={status.value}>
            {status.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-2 text-small text-danger">{error}</p>}
    </li>
  )
}
