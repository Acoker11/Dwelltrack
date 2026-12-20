import useFetch from '../api/useFetch'
import { formatMoney } from '../format'

// Compares the landlord's rent with HUD's fair market rent (FMR) for the area.
// It loads on its own, so a slow HUD answer never holds up the rest of the property page.
export default function FairMarketRentCard({ propertyId }) {
  const { data, loading, error, reload } = useFetch(`/api/properties/${propertyId}/fair-market-rent/`)

  if (loading) {
    return (
      <div role="status" className="rounded-card border border-line-subtle bg-surface p-card text-ink-muted shadow-card">
        Checking market rent…
      </div>
    )
  }

  // Two ways to get here: the request itself failed (error), or the request worked but Django
  // could not get HUD's number (fair_market_rent is null, and message says why).
  if (error || data.fair_market_rent === null) {
    return (
      <div className="rounded-card border border-line-subtle bg-surface p-card shadow-card">
        <h2 className="text-h2">Market rent unavailable right now</h2>
        <p className="mt-1 text-ink-muted">{error ? error.message : data.message}</p>
        {!error && (
          <p className="mt-2">
            Your rent: <span className="font-bold">{formatMoney(data.monthly_rent)}</span>
          </p>
        )}
        <button
          onClick={reload}
          className="mt-2 inline-flex min-h-11 items-center text-primary underline underline-offset-4"
        >
          Try again
        </button>
      </div>
    )
  }

  // The API sends difference = your rent minus the fair market rent, so negative means below market.
  // The words say which way it is; the color and the arrow only repeat it, so color is never the only clue.
  const difference = Number(data.difference)
  let style = 'border-line bg-neutral-bg text-ink'
  let icon = '='
  let verdict = 'At market rate'
  if (difference < 0) {
    style = 'border-success bg-success-bg text-success'
    icon = '↓'
    verdict = `${formatMoney(Math.abs(difference))} below market`
  } else if (difference > 0) {
    style = 'border-warning bg-warning-bg text-warning'
    icon = '↑'
    verdict = `${formatMoney(difference)} above market`
  }

  const area = data.fmr_area === 'MSA level' ? 'MSA level' : `ZIP ${data.fmr_area}`
  const bedrooms = `${data.num_bedrooms} bedroom${data.num_bedrooms === 1 ? '' : 's'}`

  return (
    <div className="rounded-card border border-line-subtle bg-surface p-card shadow-card">
      <h2 className="text-h2">Market rent</h2>
      {/* Only the dollar amounts are bold (key numbers); the spans add no text. */}
      <p className="mt-2">
        Your rent: <span className="font-bold">{formatMoney(data.monthly_rent)}</span>
      </p>
      <p>
        HUD fair market rent ({bedrooms}):{' '}
        <span className="font-bold">{formatMoney(data.fair_market_rent)}</span>
      </p>
      {/* aria-hidden: screen readers skip the arrow, because the words already say it. */}
      <p className={`mt-3 flex items-center gap-2 rounded-card border-2 px-3 py-2 ${style}`}>
        <span aria-hidden="true">{icon}</span>
        {verdict}
      </p>
      <p className="mt-2 text-small text-ink-muted">Area used: {area}</p>
    </div>
  )
}
