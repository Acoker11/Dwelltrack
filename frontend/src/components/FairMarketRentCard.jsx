import useFetch from '../api/useFetch'
import { formatMoney } from '../format'

// Compares the landlord's rent with HUD's fair market rent (FMR) for the area.
// It loads on its own, so a slow HUD answer never holds up the rest of the property page.
export default function FairMarketRentCard({ propertyId }) {
  const { data, loading, error, reload } = useFetch(`/api/properties/${propertyId}/fair-market-rent/`)

  if (loading) {
    return (
      <div role="status" className="mt-4 rounded border border-gray-300 bg-gray-50 p-3 text-sm text-gray-500">
        Checking market rent…
      </div>
    )
  }

  // Two ways to get here: the request itself failed (error), or the request worked but Django
  // could not get HUD's number (fair_market_rent is null, and message says why).
  if (error || data.fair_market_rent === null) {
    return (
      <div className="mt-4 rounded border border-gray-300 bg-gray-50 p-3">
        <h2 className="font-bold">Market rent unavailable right now</h2>
        <p className="text-sm text-gray-600">{error ? error.message : data.message}</p>
        {!error && <p className="mt-2 text-sm">Your rent: {formatMoney(data.monthly_rent)}</p>}
        <button onClick={reload} className="mt-2 text-sm font-medium text-blue-600 underline">
          Try again
        </button>
      </div>
    )
  }

  // The API sends difference = your rent minus the fair market rent, so negative means below market.
  // Both the color and the words say which way it is, so color is never the only clue.
  const difference = Number(data.difference)
  let style = 'border-gray-300 bg-gray-50 text-gray-800'
  let verdict = 'At market rate'
  if (difference < 0) {
    style = 'border-green-600 bg-green-50 text-green-800'
    verdict = `${formatMoney(Math.abs(difference))} below market`
  } else if (difference > 0) {
    style = 'border-amber-500 bg-amber-50 text-amber-800'
    verdict = `${formatMoney(difference)} above market`
  }

  const area = data.fmr_area === 'MSA level' ? 'MSA level' : `ZIP ${data.fmr_area}`
  const bedrooms = `${data.num_bedrooms} bedroom${data.num_bedrooms === 1 ? '' : 's'}`

  return (
    <div className="mt-4 rounded border border-gray-300 p-3">
      <h2 className="font-bold">Market rent</h2>
      <p className="mt-1">Your rent: {formatMoney(data.monthly_rent)}</p>
      <p>
        HUD fair market rent ({bedrooms}): {formatMoney(data.fair_market_rent)}
      </p>
      <p className={`mt-2 rounded border px-2 py-1 font-medium ${style}`}>{verdict}</p>
      <p className="mt-2 text-sm text-gray-600">Area used: {area}</p>
    </div>
  )
}
