import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homePath } from '../homePath'

// Wraps a page that needs a logged-in user. `role` limits it to landlords or tenants.
export function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth()

  if (loading) return <p className="p-8 text-gray-500">Loading…</p> // still asking /me/
  if (!user) return <Navigate to="/login" replace /> // logged out
  if (role && user.role !== role) return <Navigate to={homePath(user.role)} replace /> // wrong role
  return children
}

// Wraps Login/Register: a logged-in user has no reason to see them.
export function PublicRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) return <p className="p-8 text-gray-500">Loading…</p>
  if (user) return <Navigate to={homePath(user.role)} replace />
  return children
}

// The "/" page: nothing to show, just send people where they belong.
export function RoleRedirect() {
  const { user, loading } = useAuth()

  if (loading) return <p className="p-8 text-gray-500">Loading…</p>
  return <Navigate to={user ? homePath(user.role) : '/login'} replace />
}
