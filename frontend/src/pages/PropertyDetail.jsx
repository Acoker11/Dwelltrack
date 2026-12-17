import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import client from '../api/client'
import { parseError } from '../api/errors'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import FairMarketRentCard from '../components/FairMarketRentCard'
import Header from '../components/Header'
import RequestRow from '../components/RequestRow'
import { formatMoney, ordinal } from '../format'

export default function PropertyDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const property = useFetch(`/api/properties/${id}/`)
  const requests = useFetch(`/api/maintenance-requests/?property=${id}`)

  const [copyState, setCopyState] = useState('idle') // 'idle' | 'copied' | 'failed'
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(property.data.property_code)
      setCopyState('copied')
    } catch {
      setCopyState('failed') // the browser refused (for example, not on localhost or HTTPS)
    }
    setTimeout(() => setCopyState('idle'), 2000)
  }

  async function deleteProperty() {
    setDeleting(true)
    setDeleteError('')
    try {
      await client.delete(`/api/properties/${id}/`) // 204 No Content
      navigate('/landlord')
    } catch (err) {
      setDeleteError(parseError(err).message)
      setDeleting(false)
    }
  }

  // Replace one request in the list with the version the server just sent back.
  function replaceRequest(updated) {
    requests.setData((list) => list.map((request) => (request.id === updated.id ? updated : request)))
  }

  function retry() {
    if (property.error) property.reload()
    if (requests.error) requests.reload()
  }

  let content
  if (property.loading || requests.loading) {
    content = <p className="text-gray-500">Loading…</p>
  } else if (property.error?.status === 404) {
    // Someone else's property (or one that doesn't exist) also comes back as 404.
    content = (
      <>
        <p className="mb-3">Property not found.</p>
        <Link to="/landlord" className="text-blue-600">Back to my properties</Link>
      </>
    )
  } else if (property.error || requests.error) {
    content = <ErrorMessage message={(property.error || requests.error).message} onRetry={retry} />
  } else {
    const p = property.data
    content = (
      <>
        <h1 className="text-2xl font-bold">{p.address}</h1>
        <p className="text-gray-600">
          {p.city}, {p.state} {p.zip_code}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2 rounded border border-gray-300 p-3">
          <p>
            <span className="text-sm text-gray-600">Property code</span>
            <br />
            <span data-testid="property-code" className="font-mono text-lg font-bold">{p.property_code}</span>
          </p>
          <button onClick={copyCode} className="rounded border border-blue-600 px-3 py-1 text-blue-700">
            {copyState === 'copied' ? 'Copied!' : 'Copy'}
          </button>
        </div>
        {copyState === 'failed' && (
          <p className="mt-1 text-sm text-red-600">Copy failed. Select the code and copy it by hand.</p>
        )}
        <p className="mt-1 text-sm text-gray-600">Give this code to your tenant so they can register.</p>

        <div className="mt-4 rounded border-2 border-green-600 p-3">
          <p>Rent {formatMoney(p.monthly_rent)} · due on the {ordinal(p.rent_due_day)}</p>
          <p className="text-sm text-gray-600">
            {p.num_bedrooms} bedroom{p.num_bedrooms === 1 ? '' : 's'}
            {p.square_feet !== null && ` · ${p.square_feet} sq ft`}
          </p>
        </div>

        <FairMarketRentCard propertyId={id} />

        <h2 className="mb-3 mt-8 text-xl font-bold">Requests</h2>
        {requests.data.length === 0 ? (
          <p className="text-gray-600">No requests yet.</p>
        ) : (
          <ul className="space-y-3">
            {requests.data.map((request) => (
              <RequestRow key={request.id} request={request} onUpdated={replaceRequest} />
            ))}
          </ul>
        )}

        <div className="mt-8 flex gap-2">
          <Link
            to={`/landlord/properties/${id}/edit`}
            className="flex-1 rounded border border-gray-400 py-2 text-center font-medium"
          >
            Edit
          </Link>
          {!confirmingDelete && (
            <button
              onClick={() => setConfirmingDelete(true)}
              className="flex-1 rounded border border-red-600 py-2 font-medium text-red-700"
            >
              Delete
            </button>
          )}
        </div>

        {confirmingDelete && (
          <div className="mt-3 rounded border border-red-600 bg-red-50 p-3">
            <p className="text-sm">
              Delete this property and its {requests.data.length} request
              {requests.data.length === 1 ? '' : 's'}? Tenants linked to it will be unlinked. This
              cannot be undone.
            </p>
            {deleteError && <p className="mt-2 text-sm text-red-700">{deleteError}</p>}
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="flex-1 rounded border border-gray-400 bg-white py-2"
              >
                Cancel
              </button>
              <button
                onClick={deleteProperty}
                disabled={deleting}
                className="flex-1 rounded bg-red-600 py-2 font-medium text-white disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Yes, delete'}
              </button>
            </div>
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">
        <Link to="/landlord" className="mb-4 block text-sm text-blue-600">
          ← My properties
        </Link>
        {content}
      </main>
    </>
  )
}
