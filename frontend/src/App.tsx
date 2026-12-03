import { Route, Routes } from 'react-router-dom'
import { RequireStaff } from './auth'
import Header from './components/Header'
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

export default function App() {
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Header />
      <main id="main" className="container">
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
