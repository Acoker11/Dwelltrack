import { useState } from 'react'
import { Link } from 'react-router-dom'
import { parseError } from '../api/errors'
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

  const toggleClass = (active) =>
    `flex-1 rounded border py-2 font-medium ${
      active ? 'border-blue-600 text-blue-700' : 'border-gray-300 text-gray-600'
    }`

  return (
    <main className="mx-auto mt-10 max-w-sm px-4 pb-10">
      <h1 className="mb-6 text-center text-3xl font-bold">Create account</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex gap-2">
          <button type="button" onClick={() => setRole('landlord')} className={toggleClass(role === 'landlord')}>
            Landlord
          </button>
          <button type="button" onClick={() => setRole('tenant')} className={toggleClass(role === 'tenant')}>
            Tenant
          </button>
        </div>
        {errors.message && (
          <p className="rounded bg-red-100 p-3 text-sm text-red-700">{errors.message}</p>
        )}
        {errors.fields.role && <p className="text-sm text-red-600">{errors.fields.role}</p>}
        <div className="flex gap-2">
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
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded border border-blue-600 py-2 font-medium text-blue-700 disabled:opacity-50"
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center">
        <Link to="/login" className="text-blue-600">
          Have an account? Log in
        </Link>
      </p>
    </main>
  )
}
