import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, isUnauthorized, type DashboardEventResponse } from '../api'
import { useAuth } from '../auth'
import { formatEventTime } from '../format'
import { EventStatusBadge } from '../components/StatusBadge'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const saved = (location.state as { saved?: string } | null)?.saved
  const [events, setEvents] = useState<DashboardEventResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showPast, setShowPast] = useState(false)

  const load = useCallback(() => {
    api.dashboard()
      .then((list) => {
        setEvents(list)
        setError(null)
      })
      .catch((err: Error) => {
        if (isUnauthorized(err)) {
          navigate('/staff/login', { state: { from: '/staff/dashboard' } })
          return
        }
        setError(err.message)
      })
  }, [navigate])

  useEffect(load, [load])

  if (error) return <p className="alert alert-error">Could not load the dashboard: {error}</p>
  if (!events) return <p className="muted">Loading dashboard…</p>

  const upcoming = events.filter((e) => !e.ended)
  const past = events.filter((e) => e.ended)
  const isOrganizer = user?.role === 'ORGANIZER'

  return (
    <div className="stack">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <h1 style={{ margin: 0 }}>Dashboard</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="button-secondary" onClick={load}>Refresh</button>
          {isOrganizer && <Link to="/staff/events/new" className="button">New event</Link>}
        </div>
      </div>
      {saved && <p className="alert alert-success" style={{ margin: 0 }}>Saved “{saved}”.</p>}

      {upcoming.length === 0 && <p className="muted">No upcoming events.</p>}
      {upcoming.map((e) => <DashboardCard key={e.id} event={e} canEdit={isOrganizer} />)}

      {past.length > 0 && (
        <div>
          <button type="button" className="link-button" onClick={() => setShowPast(!showPast)}>
            {showPast ? 'Hide' : 'Show'} past events ({past.length})
          </button>
        </div>
      )}
      {showPast && past.map((e) => <DashboardCard key={e.id} event={e} canEdit={isOrganizer} />)}
    </div>
  )
}

function DashboardCard({ event, canEdit }: { event: DashboardEventResponse; canEdit: boolean }) {
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  async function exportCsv() {
    setExporting(true)
    setExportError(null)
    try {
      await api.exportCsv(event.id)
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className={`card${event.ended ? ' event-card-ended' : ''}`}>
      <div className="event-card-title">
        <h2>{event.name}</h2>
        <EventStatusBadge status={event.status} />
        {event.ended && <span className="badge badge-neutral">Ended</span>}
      </div>
      <div className="meta">
        <span>{formatEventTime(event.startsAt, event.endsAt)}</span>
        {event.venue && <span>{event.venue}</span>}
      </div>

      <div className="totals">
        <Stat label="Capacity" value={event.capacity} />
        <Stat label="Confirmed" value={event.confirmed} hint="incl. checked in" />
        <Stat label="Checked in" value={event.checkedIn} />
        <Stat label="Waitlisted" value={event.waitlisted} />
        <Stat label="Cancelled" value={event.cancelled} />
        <Stat
          label="No-shows"
          value={event.noShows ?? '—'}
          hint={event.noShows === null ? 'after the event starts' : 'confirmed, not checked in'}
        />
      </div>

      <div className="actions">
        <Link to={`/staff/events/${event.id}/attendees`} className="button button-secondary">Attendees</Link>
        {!event.ended && event.status !== 'DRAFT' && (
          <Link to={`/staff/checkin?event=${event.id}`} className="button button-secondary">Check-in</Link>
        )}
        {canEdit && (
          <button type="button" className="button-secondary" onClick={exportCsv} disabled={exporting}>
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
        )}
        {canEdit && <Link to={`/staff/events/${event.id}/edit`} className="button button-secondary">Edit</Link>}
      </div>
      {exportError && <p className="alert alert-error" role="alert">{exportError}</p>}
    </section>
  )
}

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="total">
      <span className="total-label">{label}</span>
      <span className="total-value">{value}</span>
      {hint && <span className="total-label">{hint}</span>}
    </div>
  )
}
