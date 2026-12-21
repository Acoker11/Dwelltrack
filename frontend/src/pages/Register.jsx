import { useState } from 'react'
import { Link } from 'react-router-dom'
import { parseError } from '../api/errors'
import AuthLayout from '../components/AuthLayout'
import ErrorMessage from '../components/ErrorMessage'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const { register } = useAuth()
  const [role, setRole] = useState('tenant') // the wireframe starts on Tenant
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirm_password: '',
    property_code: '',
  })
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

    const data = { ...form, role }
    if (role === 'landlord') delete data.property_code // only tenants send a code

    try {
      await register(data)
      // Success: the user is logged in, so PublicRoute redirects to their dashboard.
    } catch (error) {
      setErrors(parseError(error))
      setSubmitting(false)
    }
  }

  // Selected = filled blue with white text; not selected = white with a gray border. The change is
  // light vs dark (not just a hue), and aria-pressed tells screen readers which one is selected.
  const toggleClass = (active) =>
    `inline-flex min-h-11 flex-1 items-center justify-center rounded-card border-2 px-4 py-2 ${
      active ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink'
    }`

  return (
    <AuthLayout title="Create your account">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setRole('landlord')}
            aria-pressed={role === 'landlord'}
            className={toggleClass(role === 'landlord')}
          >
            Landlord
          </button>
          <button
            type="button"
            onClick={() => setRole('tenant')}
            aria-pressed={role === 'tenant'}
            className={toggleClass(role === 'tenant')}
          >
            Tenant
          </button>
        </div>
        {errors.message && <ErrorMessage message={errors.message} />}
        {errors.fields.role && <p className="text-small text-danger">{errors.fields.role}</p>}
        {/* Side by side from the sm breakpoint; stacked on narrow screens and at 200% zoom. */}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="First name" name="first_name" value={form.first_name}
            onChange={handleChange} error={errors.fields.first_name} />
          <FormField label="Last name" name="last_name" value={form.last_name}
            onChange={handleChange} error={errors.fields.last_name} />
        </div>
        <FormField label="Email" name="email" type="email" value={form.email}
          onChange={handleChange} error={errors.fields.email} />
        <FormField label="Password" name="password" type="password" value={form.password}
          onChange={handleChange} error={errors.fields.password} />
        <FormField label="Confirm password" name="confirm_password" type="password"
          value={form.confirm_password} onChange={handleChange} error={errors.fields.confirm_password} />
        {role === 'tenant' && (
          <FormField label="Property code" name="property_code" value={form.property_code}
            onChange={handleChange} error={errors.fields.property_code} placeholder="e.g. DT-4F9A2C" />
        )}
        {/* Full-width primary button: white on blue (8.72:1), 44px tall. */}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-card border-2 border-primary bg-primary px-4 py-2 text-white disabled:cursor-not-allowed disabled:border-line disabled:bg-neutral-bg disabled:text-ink-muted"
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center">
        <Link to="/login" className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">
          Have an account? Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
