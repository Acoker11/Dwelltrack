import { useState } from 'react'
import { Link } from 'react-router-dom'
import { parseError } from '../api/errors'
import { PRIORITIES } from '../labels'
import ErrorMessage from './ErrorMessage'
import FormField from './FormField'
import FormSelect from './FormSelect'
import FormTextarea from './FormTextarea'

export const EMPTY_REQUEST = { subject: '', description: '', priority: 'medium' }

// Shared by "New request" and "Edit request".
//   initialValues: what the inputs start with (empty for new, the saved request for edit)
//   onSubmit:      async function that sends the data to the API; if it throws, we show the errors
//   cancelTo:      where the Cancel (or Back) link goes
//   readOnly:      show the request but don't allow changes (once the landlord has started on it)
export default function RequestForm({ initialValues, onSubmit, submitLabel, cancelTo, readOnly = false }) {
  const [form, setForm] = useState(initialValues)
  const [errors, setErrors] = useState({ message: '', fields: {} })
  const [submitting, setSubmitting] = useState(false)

  // One handler for every input: the input's name says which key to update.
  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrors({ message: '', fields: {} })
    setSubmitting(true)
    try {
      // Only these three fields are ever sent. The API sets the property, submitter and status.
      await onSubmit({ subject: form.subject, description: form.description, priority: form.priority })
      // Success: the page that owns this form navigates away.
    } catch (error) {
      setErrors(parseError(error))
      setSubmitting(false)
    }
  }

  // Shorthand so each field below is one line: props for the input called `name`.
  const field = (name) => ({
    name,
    value: form[name],
    onChange: handleChange,
    error: errors.fields[name],
    disabled: readOnly,
  })

  // A tenant with no property gets a "property" error, which has no input of its own, so show it here.
  const banner = errors.message || errors.fields.property

  return (
    // noValidate turns off the browser's own pop-up checks, so every error comes from the API.
    <form onSubmit={handleSubmit} noValidate className="space-y-card">
      {banner && <ErrorMessage message={banner} />}
      <FormField label="Title" {...field('subject')} />
      <FormTextarea label="Description" {...field('description')} />
      <FormSelect
        label="Priority"
        placeholder="Select a priority"
        options={PRIORITIES}
        {...field('priority')}
      />
      <p className="text-small text-ink-muted">Status is set by the landlord.</p>
      {/* Buttons: min-h-11 = 2.75rem = 44px. Cancel/Back is secondary (strong gray border), Submit is
          the one primary action (blue, white text 8.72:1). flex-wrap lets them stack at 200% zoom. */}
      <div className="flex flex-wrap gap-3">
        <Link
          to={cancelTo}
          className="inline-flex min-h-11 items-center justify-center rounded-card border-2 border-line bg-surface px-4 py-2 text-ink"
        >
          {readOnly ? 'Back' : 'Cancel'}
        </Link>
        {!readOnly && (
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-card border-2 border-primary bg-primary px-4 py-2 text-white disabled:cursor-not-allowed disabled:border-line disabled:bg-neutral-bg disabled:text-ink-muted"
          >
            {submitting ? 'Saving…' : submitLabel}
          </button>
        )}
      </div>
    </form>
  )
}
