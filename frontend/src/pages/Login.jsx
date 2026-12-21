import { useState } from 'react'
import { Link } from 'react-router-dom'
import { parseError } from '../api/errors'
import AuthLayout from '../components/AuthLayout'
import ErrorMessage from '../components/ErrorMessage'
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
    <AuthLayout title="Welcome back">
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.message && <ErrorMessage message={errors.message} />}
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
        {/* Full-width primary button: white on blue (8.72:1), 44px tall. */}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-card border-2 border-primary bg-primary px-4 py-2 text-white disabled:cursor-not-allowed disabled:border-line disabled:bg-neutral-bg disabled:text-ink-muted"
        >
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className="mt-6 text-center">
        <Link to="/register" className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">
          Register
        </Link>
      </p>
    </AuthLayout>
  )
}
