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

// Class lists used several times on this page. The colors and sizes come from the tokens in index.css.
// Cards get a light edge and a soft shadow (decoration); buttons keep a strong 2px border (3:1 or more).
// min-h-11 = 2.75rem = 44px, a touch target big enough for any finger.
// Bold is kept for the page title, key numbers and request titles only, so everything else is regular weight.
const card = 'rounded-card border border-line-subtle bg-surface p-card shadow-card'
const button =
  'inline-flex min-h-11 items-center justify-center rounded-card border-2 px-4 py-2 ' +
  'disabled:cursor-not-allowed disabled:border-line disabled:bg-neutral-bg disabled:text-ink-muted'
const link = 'inline-flex min-h-11 items-center text-primary underline underline-offset-4'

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
    content = <p className="mt-4 text-ink-muted">Loading…</p>
  } else if (property.error?.status === 404) {
    // Someone else's property (or one that doesn't exist) also comes back as 404.
    content = (
      <>
        <p className="mt-4 mb-2">Property not found.</p>
        <Link to="/landlord" className={link}>Back to my properties</Link>
      </>
    )
  } else if (property.error || requests.error) {
    content = <ErrorMessage message={(property.error || requests.error).message} onRetry={retry} />
  } else {
    const p = property.data
    content = (
      <>
        <h1 className="mt-4 text-h1 font-bold break-words">{p.address}</h1>
        <p className="text-ink-muted">
          {p.city}, {p.state} {p.zip_code}
        </p>

        {/* One column on narrow screens; from the lg breakpoint (64rem) two columns: requests on
            the left, a 22rem sidebar on the right. minmax(0, 1fr) lets long words shrink instead
            of pushing the sidebar off the screen. The code order (requests, then sidebar) is also
            the reading and Tab order, so what you see always matches what a screen reader says. */}
        <div className="mt-section grid gap-section lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <section>
            <h2 className="mb-4 text-h2">Requests</h2>
            {requests.data.length === 0 ? (
              <p className={`${card} text-ink-muted`}>No requests yet.</p>
            ) : (
              <ul className="space-y-card">
                {requests.data.map((request) => (
                  <RequestRow key={request.id} request={request} onUpdated={replaceRequest} />
                ))}
              </ul>
            )}
          </section>

          <aside aria-label="Property details" className="space-y-card">
            <div className={card}>
              <p className="text-small text-ink-muted">Property code</p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                {/* No monospace here: Atkinson Hyperlegible already tells 0/O and 1/l/I apart. */}
                <span data-testid="property-code" className="text-h2 font-bold tracking-wide break-all">
                  {p.property_code}
                </span>
                {/* The page's one primary action, so it gets the one accent color, filled. */}
                <button onClick={copyCode} className={`${button} border-primary bg-primary text-white`}>
                  {copyState === 'copied' ? 'Copied!' : 'Copy'}
                </button>
              </div>
              {/* Always on the page (empty when idle), so screen readers notice when text appears in it. */}
              <p role="status" aria-live="polite" className="mt-2 text-small">
                {copyState === 'copied' && <span className="text-success">Code copied.</span>}
                {copyState === 'failed' && (
                  <span className="text-danger">Copy failed. Select the code and copy it by hand.</span>
                )}
              </p>
              <p className="mt-1 text-small text-ink-muted">Give this code to your tenant so they can register.</p>
            </div>

            <div className={card}>
              {/* Only the amount is bold. The span adds no text, so the sentence reads the same. */}
              <p>
                Rent <span className="font-bold">{formatMoney(p.monthly_rent)}</span> · due on the{' '}
                {ordinal(p.rent_due_day)}
              </p>
              <p className="text-small text-ink-muted">
                {p.num_bedrooms} bedroom{p.num_bedrooms === 1 ? '' : 's'}
                {p.square_feet !== null && ` · ${p.square_feet} sq ft`}
              </p>
            </div>

            <FairMarketRentCard propertyId={id} />

            <div className="flex gap-3">
              <Link
                to={`/landlord/properties/${id}/edit`}
                className={`${button} flex-1 border-line bg-surface text-ink`}
              >
                Edit
              </Link>
              {!confirmingDelete && (
                <button
                  onClick={() => setConfirmingDelete(true)}
                  className={`${button} flex-1 border-danger bg-surface text-danger`}
                >
                  Delete
                </button>
              )}
            </div>

            {confirmingDelete && (
              /* The one card that keeps a strong red border: here the border is part of the warning. */
              <div className="rounded-card border-2 border-danger bg-danger-bg p-card shadow-card">
                <p>
                  Delete this property and its {requests.data.length} request
                  {requests.data.length === 1 ? '' : 's'}? Tenants linked to it will be unlinked. This
                  cannot be undone.
                </p>
                {deleteError && <p className="mt-2 text-danger">{deleteError}</p>}
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleting}
                    className={`${button} flex-1 border-line bg-surface text-ink`}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={deleteProperty}
                    disabled={deleting}
                    className={`${button} flex-1 border-danger bg-danger text-white`}
                  >
                    {deleting ? 'Deleting…' : 'Yes, delete'}
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      </>
    )
  }

  // a11y-page turns on the focus ring rule in index.css. The font, 18px size and colors are set
  // here (not on <body>) so only this page changes for now.
  return (
    <div className="a11y-page min-h-screen bg-canvas font-body text-body text-ink">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-section">
        <Link to="/landlord" className={link}>
          ← My properties
        </Link>
        {content}
      </main>
    </div>
  )
}
