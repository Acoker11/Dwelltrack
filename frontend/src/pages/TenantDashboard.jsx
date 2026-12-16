import { Link } from 'react-router-dom'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import { formatDate, formatMoney, ordinal } from '../format'
import { PRIORITY_STYLES, statusLabel } from '../labels'

export default function TenantDashboard() {
  // Two independent requests. For a tenant, the API only ever returns their own data.
  const properties = useFetch('/api/properties/')
  const requests = useFetch('/api/maintenance-requests/')

  const loading = properties.loading || requests.loading
  const error = properties.error || requests.error

  // "Try again" re-runs whichever request(s) failed.
  function retry() {
    if (properties.error) properties.reload()
    if (requests.error) requests.reload()
  }

  let content
  if (loading) {
    content = <p className="text-gray-500">Loading…</p>
  } else if (error) {
    content = <ErrorMessage message={error.message} onRetry={retry} />
  } else if (properties.data.length === 0) {
    // A tenant's property link is emptied if the landlord deletes the property.
    content = (
      <p className="rounded border border-dashed border-gray-400 p-6 text-center text-gray-600">
        Your property was removed. Please contact your landlord.
      </p>
    )
  } else {
    const property = properties.data[0] // a tenant is linked to exactly one property
    content = (
      <>
        <h1 className="text-2xl font-bold">{property.address}</h1>
        <p className="text-gray-600">
          {property.city}, {property.state} {property.zip_code}
        </p>

        <div className="mt-4 rounded border-2 border-green-600 p-3 text-center">
          Rent {formatMoney(property.monthly_rent)} · due on the {ordinal(property.rent_due_day)}
        </div>

        <h2 className="mb-3 mt-8 text-xl font-bold">My requests</h2>
        {requests.data.length === 0 ? (
          <p className="text-gray-600">No requests yet.</p>
        ) : (
          <ul className="space-y-3">
            {requests.data.map((request) => (
              <li key={request.id}>
                <Link
                  to={`/tenant/requests/${request.id}`}
                  className="block rounded border border-gray-300 p-3 hover:bg-gray-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{request.subject}</p>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[request.priority]}`}
                    >
                      {request.priority}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">
                    {statusLabel(request.status)} · {formatDate(request.submit_time)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <Link
          to="/tenant/requests/new"
          className="mt-8 block rounded border border-blue-600 py-2 text-center font-medium text-blue-700"
        >
          + New request
        </Link>
      </>
    )
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">{content}</main>
    </>
  )
}
