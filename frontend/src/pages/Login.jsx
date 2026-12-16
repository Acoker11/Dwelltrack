import { useState } from 'react'
import { Link } from 'react-router-dom'
import { parseError } from '../api/errors'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({ message: '', fields: {} })
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault() // stop the browser's own form submit (a full page reload)
    setErrors({ message: '', fields: {} })
    setSubmitting(true)
    try {
      await login(email, password)
      // Success: user is now set, so PublicRoute redirects to the right dashboard.
    } catch (error) {
      setErrors(parseError(error))
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto mt-16 max-w-sm px-4">
      <h1 className="mb-8 text-center text-3xl font-bold">DwellTrack</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.message && (
          <p className="rounded bg-red-100 p-3 text-sm text-red-700">{errors.message}</p>
        )}
        <FormField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.fields.email}
        />
        <FormField
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.fields.password}
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded border border-blue-600 py-2 font-medium text-blue-700 disabled:opacity-50"
        >
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="mt-6 text-center">
        <Link to="/register" className="text-blue-600">
          Register
        </Link>
      </p>
    </main>
  )
}
