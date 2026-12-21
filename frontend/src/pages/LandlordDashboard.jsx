import { Link } from 'react-router-dom'
import useFetch from '../api/useFetch'
import ErrorMessage from '../components/ErrorMessage'
import Header from '../components/Header'
import { formatMoney, ordinal } from '../format'

// Class lists used several times on this page, the same ones as the property detail page.
// The colors and sizes come from the tokens in index.css.
// min-h-11 = 2.75rem = 44px, a touch target big enough for any finger.
const card = 'rounded-card border border-line-subtle bg-surface p-card shadow-card'
const primaryButton =
  'inline-flex min-h-11 items-center justify-center rounded-card border-2 border-primary bg-primary px-4 py-2 text-white'
// One column on narrow screens (and at 200% zoom), 2 columns from 40rem, 3 from 64rem.
// gap-card keeps the same 1.5rem gap between every card on the page.
const grid = 'grid gap-card sm:grid-cols-2 lg:grid-cols-3'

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

  // The page's main action. It is shown in the title row on every state of the page (loading and
  // errors too), and again inside the empty card, so it is saved in a variable once.
  const addPropertyLink = (
    <Link to="/landlord/properties/new" className={primaryButton}>
      + Add property
    </Link>
  )

  let content
  if (loading) {
    content = <p className="text-ink-muted">Loading…</p>
  } else if (error) {
    content = <ErrorMessage message={error.message} onRetry={retry} />
  } else {
    // Both requests succeeded, so both .data values are arrays.
    const open = openRequests.data
    const urgentCount = open.filter((request) => request.priority === 'urgent').length

    content = (
      <>
        <section>
          <h2 className="mb-4 text-h2">Open requests</h2>
          {/* A description list: each <dt> is a label, each <dd> its value. Labels are regular
              and muted, numbers are big and bold, so they are easy to find at a glance. */}
          <dl className={grid}>
            <div className={card}>
              <dt className="text-ink-muted">Open</dt>
              <dd className="mt-1 text-h2 font-bold">{open.length}</dd>
            </div>
            <div className={card}>
              <dt className="text-ink-muted">Urgent</dt>
              <dd className="mt-1 text-h2 font-bold">{urgentCount}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-section">
          <h2 className="mb-4 text-h2">My properties</h2>

          {properties.data.length === 0 ? (
            <div className={card}>
              <p>Add your first property to get started.</p>
              <div className="mt-4">{addPropertyLink}</div>
            </div>
          ) : (
            <ul className={grid}>
              {properties.data.map((property) => {
                // Each request has a `property` id, so count the open ones that point at this property.
                const openCount = open.filter((request) => request.property === property.id).length
                return (
                  <li key={property.id}>
                    {/* The whole card is the link. h-full makes every card in a row the same height.
                        The address is blue and underlined so it looks like a link without hovering;
                        the global focus ring in index.css outlines the whole card for keyboard users. */}
                    <Link to={`/landlord/properties/${property.id}`} className={`${card} block h-full`}>
                      <h3 className="font-bold text-primary underline underline-offset-4 break-words">
                        {property.address}
                      </h3>
                      <p className="text-ink-muted">
                        {property.city}, {property.state} {property.zip_code}
                      </p>

                      {/* Label (regular, muted) next to its value (bold). flex-wrap lets a long
                          value drop below its label at 200% zoom instead of overflowing. */}
                      <dl className="mt-3 space-y-1">
                        <div className="flex flex-wrap gap-x-2">
                          <dt className="text-ink-muted">Rent</dt>
                          <dd className="font-bold">{formatMoney(property.monthly_rent)}</dd>
                        </div>
                        <div className="flex flex-wrap gap-x-2">
                          <dt className="text-ink-muted">Due</dt>
                          <dd>
                            <span className="font-bold">{ordinal(property.rent_due_day)}</span> of the month
                          </dd>
                        </div>
                        <div className="flex flex-wrap gap-x-2">
                          <dt className="text-ink-muted">Property code</dt>
                          <dd className="font-bold break-all">{property.property_code}</dd>
                        </div>
                      </dl>

                      {/* Open count: the words inside a rounded pill border, like the tenant's status pill. */}
                      <span className="mt-3 inline-block rounded-full border-2 border-line px-3 text-small">
                        {openCount} open
                      </span>
                    </Link>
                  </li>
                )
              })}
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
      <main className="mx-auto max-w-6xl px-4 py-section">
        {/* Title row: the button sits right next to the title (gap-4). flex-wrap moves it below
            the title when there isn't room, on narrow screens and at 200% zoom. */}
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-h1 font-bold">Landlord dashboard</h1>
          {addPropertyLink}
        </div>
        <div className="mt-section">{content}</div>
      </main>
    </div>
  )
}
