import { useState } from 'react'
import { Link } from 'react-router-dom'
import { parseError } from '../api/errors'
import ErrorMessage from './ErrorMessage'
import { US_STATES } from '../usStates'
import FormField from './FormField'
import FormSelect from './FormSelect'

export const EMPTY_PROPERTY = {
  address: '',
  city: '',
  state: '',
  zip_code: '',
  num_bedrooms: '',
  square_feet: '',
  monthly_rent: '',
  rent_due_day: '',
}

// Shared by "Add property" and "Edit property".
//   initialValues: what the inputs start with (empty for add, the saved property for edit)
//   onSubmit:      async function that sends the data to the API; if it throws, we show the errors
//   cancelTo:      where the Cancel link goes
export default function PropertyForm({ initialValues, onSubmit, submitLabel, cancelTo }) {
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

    // Square feet is optional, and an empty string is not a number, so send null instead.
    const data = { ...form, square_feet: form.square_feet === '' ? null : form.square_feet }

    try {
      await onSubmit(data)
      // Success: the page that owns this form navigates away.
    } catch (error) {
      setErrors(parseError(error))
      setSubmitting(false)
    }
  }

  // Shorthand so each field below is one line: props for the input called `name`.
  const field = (name) => ({ name, value: form[name], onChange: handleChange, error: errors.fields[name] })

  return (
    // noValidate turns off the browser's own pop-up checks, so every error comes from the API
    // and shows up under the matching field.
    <form onSubmit={handleSubmit} noValidate className="space-y-card">
      {errors.message && <ErrorMessage message={errors.message} />}
      <FormField label="Address" {...field('address')} />
      {/* grid-cols-1 is one column (below 40rem and at 200% zoom); from sm, two equal columns. */}
      <div className="grid grid-cols-1 gap-card sm:grid-cols-2">
        <FormField label="City" {...field('city')} />
        <FormSelect
          label="State"
          placeholder="Select a state"
          options={US_STATES.map((state) => ({ value: state.code, label: `${state.name} (${state.code})` }))}
          {...field('state')}
        />
      </div>
      <FormField label="ZIP code" {...field('zip_code')} />
      <div className="grid grid-cols-1 gap-card sm:grid-cols-2">
        <FormField label="Bedrooms" type="number" min="0" {...field('num_bedrooms')} />
        <FormField label="Square feet (optional)" type="number" min="0" {...field('square_feet')} />
      </div>
      <FormField label="Monthly rent ($)" type="number" min="0" step="0.01" {...field('monthly_rent')} />
      <FormField label="Rent due day (1-28)" type="number" min="1" max="28" {...field('rent_due_day')} />
      {/* Buttons: min-h-11 = 2.75rem = 44px. Cancel is secondary (strong gray border), Save is the
          one primary action (blue, white text 8.72:1). flex-wrap lets them stack at 200% zoom. */}
      <div className="flex flex-wrap gap-3">
        <Link
          to={cancelTo}
          className="inline-flex min-h-11 items-center justify-center rounded-card border-2 border-line bg-surface px-4 py-2 text-ink"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 items-center justify-center rounded-card border-2 border-primary bg-primary px-4 py-2 text-white disabled:cursor-not-allowed disabled:border-line disabled:bg-neutral-bg disabled:text-ink-muted"
        >
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
