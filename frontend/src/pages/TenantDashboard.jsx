import { Link } from 'react-router-dom'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import { formatDate, formatMoney, ordinal } from '../format'
import { PRIORITY_STYLES, statusLabel } from '../labels'

// Class lists used several times on this page, the same ones as the property detail page.
// The colors and sizes come from the tokens in index.css.
// min-h-11 = 2.75rem = 44px, a touch target big enough for any finger.
const card = 'rounded-card border border-line-subtle bg-surface p-card shadow-card'
const primaryButton =
  'inline-flex min-h-11 items-center justify-center rounded-card border-2 border-primary bg-primary px-4 py-2 text-white'
// One column on narrow screens (and at 200% zoom), 2 columns from 40rem, 3 from 64rem.
// gap-card keeps the same 1.5rem gap between every card on the page.
const grid = 'grid gap-card sm:grid-cols-2 lg:grid-cols-3'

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
    content = <p className="text-ink-muted">Loading…</p>
  } else if (error) {
    content = <ErrorMessage message={error.message} onRetry={retry} />
  } else if (properties.data.length === 0) {
    // A tenant's property link is emptied if the landlord deletes the property.
    content = <p className={card}>Your property was removed. Please contact your landlord.</p>
  } else {
    const property = properties.data[0] // a tenant is linked to exactly one property

    // The page's main action. It is shown in two places (at the top under the address, and inside
    // the empty card when there are no requests yet), so it is saved in a variable once.
    const newRequestLink = (
      <Link to="/tenant/requests/new" className={primaryButton}>
        + New request
      </Link>
    )

    content = (
      <>
        <h1 className="text-h1 font-bold break-words">{property.address}</h1>
        <p className="text-ink-muted">
          {property.city}, {property.state} {property.zip_code}
        </p>
        {/* inline-flex keeps the button only as wide as its text, so it sits on the left. */}
        <div className="mt-4">{newRequestLink}</div>

        <section className="mt-section">
          <h2 className="mb-4 text-h2">Rent</h2>
          {/* A description list: each <dt> is a label, each <dd> its value. Labels are regular
              and muted, values are big and bold, so the numbers are easy to find at a glance. */}
          <dl className={grid}>
            <div className={card}>
              <dt className="text-ink-muted">Monthly rent</dt>
              <dd className="mt-1 text-h2 font-bold">{formatMoney(property.monthly_rent)}</dd>
            </div>
            <div className={card}>
              <dt className="text-ink-muted">Due each month on the</dt>
              <dd className="mt-1 text-h2 font-bold">{ordinal(property.rent_due_day)}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-section">
          <h2 className="mb-4 text-h2">My requests</h2>

          {requests.data.length === 0 ? (
            <div className={card}>
              <p>No requests yet. When something in your home needs fixing, tell your landlord here.</p>
              <div className="mt-4">{newRequestLink}</div>
            </div>
          ) : (
            <ul className={grid}>
              {requests.data.map((request) => (
                <li key={request.id}>
                  {/* The whole card is the link. h-full makes every card in a row the same height.
                      The title is blue and underlined so it looks like a link without hovering;
                      the global focus ring in index.css outlines the whole card for keyboard users. */}
                  <Link to={`/tenant/requests/${request.id}`} className={`${card} block h-full`}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="min-w-0 font-bold text-primary underline underline-offset-4 break-words">
                        {request.subject}
                      </h3>
                      {/* Same badge as the property detail page: a bordered box with the word. */}
                      <span
                        className={`shrink-0 rounded-card border-2 px-2 text-small ${PRIORITY_STYLES[request.priority]}`}
                      >
                        {request.priority}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                      {/* Status: the word inside a rounded pill border. The pill shape is different
                          from the square priority badge, so the two are not confused. */}
                      <span className="rounded-full border-2 border-line px-3 text-small">
                        {statusLabel(request.status)}
                      </span>
                      <span className="text-small text-ink-muted">
                        Submitted {formatDate(request.submit_time)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    )
  }

  // Same page frame as the property detail page: canvas background, Atkinson Hyperlegible,
  // 18px text, and the same max width and padding.
  return (
    <div className="min-h-screen bg-canvas font-body text-body text-ink">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-section">{content}</main>
    </div>
  )
}
