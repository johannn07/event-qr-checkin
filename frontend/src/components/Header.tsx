import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  CalendarDots, ClipboardText, List, MagnifyingGlass, Plus, QrCode, SignIn, SignOut, SquaresFour, UserGear, X,
} from '@phosphor-icons/react'
import { useAuth } from '../auth'
import '../styles/nav.css'

/**
 * Site header. On wide screens every link sits in one row; on phones the links fold into a
 * menu button so staff (7+ links) don't get two wrapped rows of tiny targets.
 */
export default function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // close the menu whenever the page changes
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  // Escape closes the menu and returns focus to the menu button
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  async function handleLogout() {
    setOpen(false)
    await logout()
    navigate('/')
  }

  return (
    <header className="site-header" data-menu-open={open}>
      <div className="container header-inner">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <rect x="1" y="1" width="6" height="6" rx="1.5" />
              <rect x="9" y="1" width="6" height="6" rx="1.5" />
              <rect x="1" y="9" width="6" height="6" rx="1.5" />
              <rect x="10" y="10" width="2.5" height="2.5" rx="0.5" />
              <rect x="12.5" y="12.5" width="2.5" height="2.5" rx="0.5" />
            </svg>
          </span>
          Event Check-in
        </Link>

        <button
          ref={toggleRef}
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X size={22} aria-hidden="true" /> : <List size={22} aria-hidden="true" />}
          <span>{open ? 'Close' : 'Menu'}</span>
        </button>

        <nav id="main-nav" className="nav" aria-label="Main">
          <NavLink to="/" end><CalendarDots size={18} aria-hidden="true" />Events</NavLink>
          <NavLink to="/tickets"><MagnifyingGlass size={18} aria-hidden="true" />Find my ticket</NavLink>
          {user ? (
            <>
              <span className="nav-divider" aria-hidden="true" />
              <span className="nav-group-label">Staff</span>
              <NavLink to="/staff/dashboard"><SquaresFour size={18} aria-hidden="true" />Dashboard</NavLink>
              <NavLink to="/staff/checkin"><QrCode size={18} aria-hidden="true" />Check-in</NavLink>
              {user.role === 'ORGANIZER' && (
                <>
                  <NavLink to="/staff/events/new"><Plus size={18} aria-hidden="true" />New event</NavLink>
                  <NavLink to="/staff/audit"><ClipboardText size={18} aria-hidden="true" />Audit log</NavLink>
                  <NavLink to="/staff/users"><UserGear size={18} aria-hidden="true" />Staff</NavLink>
                </>
              )}
              <span className="nav-divider" aria-hidden="true" />
              <span className="nav-user"><strong>{user.username}</strong> {user.role.toLowerCase()}</span>
              <button type="button" className="link-button nav-logout" onClick={handleLogout}>
                <SignOut size={18} aria-hidden="true" />Log out
              </button>
            </>
          ) : (
            <NavLink to="/staff/login"><SignIn size={18} aria-hidden="true" />Staff login</NavLink>
          )}
        </nav>
      </div>
      {open && <div className="menu-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
    </header>
  )
}
