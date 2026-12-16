import { Link } from 'react-router-dom'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import { formatMoney, ordinal } from '../format'

export default function LandlordDashboard() {
  // Two independent requests. Each one tracks its own loading and error state.
  const properties = useFetch('/api/properties/')
  const openRequests = useFetch('/api/maintenance-requests/?status=open')

  const loading = properties.loading || openRequests.loading
  const error = properties.error || openRequests.error

  // "Try again" re-runs whichever request(s) failed.
  function retry() {
    if (properties.error) properties.reload()
    if (openRequests.error) openRequests.reload()
  }

  let content
  if (loading) {
    content = <p className="text-gray-500">Loading…</p>
  } else if (error) {
    content = <ErrorMessage message={error.message} onRetry={retry} />
  } else {
    // Both requests succeeded, so both .data values are arrays.
    const open = openRequests.data
    const urgentCount = open.filter((request) => request.priority === 'urgent').length

    content = (
      <>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded border-2 border-orange-500 p-4 text-center">
            <p className="text-2xl font-bold">{open.length}</p>
            <p className="text-sm text-gray-600">open</p>
          </div>
          <div className="rounded border-2 border-red-500 p-4 text-center">
            <p className="text-2xl font-bold">{urgentCount}</p>
            <p className="text-sm text-gray-600">urgent</p>
          </div>
        </div>

        <h2 className="mb-3 mt-8 text-xl font-bold">My properties</h2>

        {properties.data.length === 0 ? (
          <p className="rounded border border-dashed border-gray-400 p-6 text-center text-gray-600">
            Add your first property to get started.
          </p>
        ) : (
          <ul className="space-y-3">
            {properties.data.map((property) => {
              // Each request has a `property` id, so count the open ones that point at this property.
              const openCount = open.filter((request) => request.property === property.id).length
              return (
                <li key={property.id}>
                  <Link
                    to={`/landlord/properties/${property.id}`}
                    className="block rounded border border-gray-300 p-4 hover:bg-gray-50"
                  >
                    <p className="font-bold">{property.address}</p>
                    <p className="text-sm text-gray-600">
                      {property.city}, {property.state} {property.zip_code}
                    </p>
                    <p className="mt-2">
                      {formatMoney(property.monthly_rent)} · due on the {ordinal(property.rent_due_day)}
                    </p>
                    <p className="text-sm text-gray-600">Property code: {property.property_code}</p>
                    <p className="mt-1 text-sm font-medium text-orange-700">{openCount} open</p>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </>
    )
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">
        {content}
        <Link
          to="/landlord/properties/new"
          className="mt-8 block rounded border border-blue-600 py-2 text-center font-medium text-blue-700"
        >
          + Add property
        </Link>
      </main>
    </>
  )
}
