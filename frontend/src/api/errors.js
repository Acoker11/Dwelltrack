// Turns a failed axios call into something a form can show.
// Returns { message, fields }:
//   message: one sentence for a banner at the top of the form
//   fields:  { email: 'text', password: 'text', ... } for the matching inputs
export function parseError(error) {
  // No response at all means the request never got an answer: server down, wrong URL, offline.
  if (!error.response) {
    return { message: "Can't reach the server. Please try again in a moment.", fields: {} }
  }

  const data = error.response.data
  const fields = {}
  let message = ''

  if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      // DRF sends a list of messages per field; show the first one.
      const text = Array.isArray(value) ? value[0] : String(value)
      if (key === 'detail' || key === 'non_field_errors') {
        message = text
      } else {
        fields[key] = text
      }
    }
  }

  if (!message && Object.keys(fields).length === 0) {
    message = 'Something went wrong. Please try again.'
  }
  return { message, fields }
}
