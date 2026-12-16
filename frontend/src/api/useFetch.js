import { useEffect, useState } from 'react'
import client from './client'
import { parseError } from './errors'

// Loads one URL and reports where the request is:
//   loading: true until the answer (or the error) arrives
//   error:   null, or { status, message } (status is undefined if the server was unreachable)
//   data:    the JSON the API sent back, or null
//   reload:  call it to fetch again (for a "Try again" button)
//   setData: replace the data yourself, e.g. after a PATCH, without asking the server again
export default function useFetch(url) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0) // changing this number re-runs the effect below

  useEffect(() => {
    // If the page changes (or the component goes away) before the answer arrives,
    // cleanup sets this flag so the late answer is ignored instead of overwriting newer state.
    let cancelled = false
    setLoading(true)
    setError(null)

    client
      .get(url)
      .then((response) => {
        if (!cancelled) setData(response.data)
      })
      .catch((err) => {
        if (!cancelled) setError({ status: err.response?.status, message: parseError(err).message })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [url, attempt])

  return { data, setData, loading, error, reload: () => setAttempt((n) => n + 1) }
}
