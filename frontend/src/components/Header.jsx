import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// The "Menu" bar from the wireframes: a link back to the dashboard and a log out button.
// White bar with a light bottom edge (decoration). Both controls are at least 44px tall (min-h-11).
// "Log out" is a plain secondary button, not red: logging out isn't destructive.
export default function Header() {
  const { logout } = useAuth()

  return (
    <header className="flex items-center justify-between border-b border-line-subtle bg-surface px-4 py-2 font-body text-ink">
      <Link to="/" className="inline-flex min-h-11 items-center text-h2 font-bold">
        DwellTrack
      </Link>
      <button
        onClick={logout}
        className="inline-flex min-h-11 items-center rounded-card border-2 border-line bg-surface px-4 py-2 text-body"
      >
        Log out
      </button>
    </header>
  )
}
