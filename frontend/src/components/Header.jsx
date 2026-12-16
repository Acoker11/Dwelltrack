import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// The "Menu" bar from the wireframes: a link back to the dashboard and a log out button.
export default function Header() {
  const { logout } = useAuth()

  return (
    <header className="flex items-center justify-between border-b border-gray-300 px-4 py-3">
      <Link to="/" className="text-lg font-bold">
        DwellTrack
      </Link>
      <button onClick={logout} className="text-sm font-medium text-red-700">
        Log out
      </button>
    </header>
  )
}
