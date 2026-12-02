import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { RequireStaff, useAuth } from './auth'
import EventsPage from './pages/EventsPage'
import EventPage from './pages/EventPage'
import TicketPage from './pages/TicketPage'
import LoginPage from './pages/LoginPage'
import CheckinPage from './pages/CheckinPage'
import AttendeesPage from './pages/AttendeesPage'
import EventFormPage from './pages/EventFormPage'
import DashboardPage from './pages/DashboardPage'
import AuditLogPage from './pages/AuditLogPage'
import StaffUsersPage from './pages/StaffUsersPage'
import NotFoundPage from './pages/NotFoundPage'

function Header() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand">Event Check-in</Link>
        <nav className="nav">
          <NavLink to="/" end>Events</NavLink>
          <NavLink to="/tickets">Find my ticket</NavLink>
          {user ? (
            <>
              <NavLink to="/staff/dashboard">Dashboard</NavLink>
              <NavLink to="/staff/checkin">Check-in</NavLink>
              {user.role === 'ORGANIZER' && (
                <>
                  <NavLink to="/staff/events/new">New event</NavLink>
                  <NavLink to="/staff/audit">Audit log</NavLink>
                  <NavLink to="/staff/users">Staff</NavLink>
                </>
              )}
              <span className="nav-user">{user.username} · {user.role.toLowerCase()}</span>
              <button type="button" className="link-button" onClick={handleLogout}>Log out</button>
            </>
          ) : (
            <NavLink to="/staff/login">Staff login</NavLink>
          )}
        </nav>
      </div>
    </header>
  )
}

export default function App() {
  return (
    <>
      <Header />
      <main className="container">
        <Routes>
          {/* Public: attendees */}
          <Route path="/" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventPage />} />
          {/* different keys so switching between these two remounts the page and clears the shown ticket */}
          <Route path="/tickets" element={<TicketPage key="find" />} />
          <Route path="/tickets/:code" element={<TicketPage key="code" />} />

          {/* Staff and organizers */}
          <Route path="/staff/login" element={<LoginPage />} />
          <Route path="/staff/checkin" element={<RequireStaff><CheckinPage /></RequireStaff>} />
          <Route path="/staff/events/:id/attendees" element={<RequireStaff><AttendeesPage /></RequireStaff>} />
          <Route path="/staff/dashboard" element={<RequireStaff><DashboardPage /></RequireStaff>} />
          <Route path="/staff/events/new" element={<RequireStaff role="ORGANIZER"><EventFormPage key="new" /></RequireStaff>} />
          <Route path="/staff/events/:id/edit" element={<RequireStaff role="ORGANIZER"><EventFormPage key="edit" /></RequireStaff>} />

          <Route path="/staff/audit" element={<RequireStaff role="ORGANIZER"><AuditLogPage /></RequireStaff>} />
          <Route path="/staff/users" element={<RequireStaff role="ORGANIZER"><StaffUsersPage /></RequireStaff>} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  )
}
