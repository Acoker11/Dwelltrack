import { useState } from 'react'
import client from '../api/client'
import { parseError } from '../api/errors'
import { formatDate } from '../format'

const STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
]

const PRIORITY_STYLES = {
  low: 'bg-gray-100 text-gray-700',
  medium: 'bg-yellow-100 text-yellow-800',
  urgent: 'bg-red-100 text-red-700',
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
    <li className="rounded border border-gray-300 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{request.subject}</p>
        <span className={`rounded px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[request.priority]}`}>
          {request.priority}
        </span>
      </div>
      <p className="mt-1 text-sm text-gray-600">Submitted {formatDate(request.submit_time)}</p>
      <select
        value={request.status}
        onChange={handleChange}
        disabled={saving}
        aria-label={`Status of ${request.subject}`}
        className="mt-2 w-full rounded border border-gray-300 bg-white px-2 py-1 disabled:opacity-50"
      >
        {STATUSES.map((status) => (
          <option key={status.value} value={status.value}>
            {status.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </li>
  )
}
