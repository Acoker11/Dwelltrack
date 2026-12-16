import { useAuth } from '../context/AuthContext'

// Placeholder: the real tenant screens come in a later chunk.
export default function TenantDashboard() {
  const { user, logout } = useAuth()

  return (
    <main className="mx-auto mt-16 max-w-sm px-4">
      <h1 className="text-2xl font-bold">Tenant dashboard</h1>
      <p className="mt-2 text-gray-600">
        Signed in as {user.first_name} {user.last_name} ({user.email})
      </p>
      <button onClick={logout} className="mt-6 w-full rounded border border-red-600 py-2 font-medium text-red-700">
        Log out
      </button>
    </main>
  )
}
