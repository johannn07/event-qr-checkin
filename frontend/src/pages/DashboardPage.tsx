import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, isUnauthorized, type DashboardEventResponse } from '../api'
import { useAuth } from '../auth'
import { formatEventTime } from '../format'
import { EventStatusBadge } from '../components/StatusBadge'
import ProgressRing from '../components/ProgressRing'
import { useToast } from '../toast'
import { ArrowClockwise, DownloadSimple, PencilSimple, Plus, QrCode, UsersThree } from '@phosphor-icons/react'
import '../styles/staff.css'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const saved = (location.state as { saved?: string } | null)?.saved
  const [events, setEvents] = useState<DashboardEventResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showPast, setShowPast] = useState(false)
  const toast = useToast()

  // "Saved …" arrives from the event form; show it once as a toast, then drop it from history
  // so a refresh doesn't show it again. The ref stops StrictMode's double effect from toasting twice.
  const savedShown = useRef(false)
  useEffect(() => {
    if (!saved || savedShown.current) return
    savedShown.current = true
    toast(`Saved “${saved}”.`)
    navigate(location.pathname, { replace: true, state: null })
  }, [saved, toast, navigate, location.pathname])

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
          <button type="button" className="button-secondary" onClick={load}>
            <ArrowClockwise size={18} aria-hidden="true" /> Refresh
          </button>
          {isOrganizer && (
            <Link to="/staff/events/new" className="button"><Plus size={18} weight="bold" aria-hidden="true" /> New event</Link>
          )}
        </div>
      </div>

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
  const toast = useToast()

  async function exportCsv() {
    setExporting(true)
    setExportError(null)
    try {
      await api.exportCsv(event.id)
      toast(`Downloaded the attendee list for ${event.name}.`)
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className={`card dash-card${event.ended ? ' event-card-ended' : ''}`}>
      <div className="dash-head">
        <div>
          <div className="event-card-title">
            <h2>{event.name}</h2>
            <EventStatusBadge status={event.status} />
            {event.ended && <span className="badge badge-neutral">Ended</span>}
          </div>
          <div className="meta">
            <span>{formatEventTime(event.startsAt, event.endsAt)}</span>
            {event.venue && <span>{event.venue}</span>}
          </div>
        </div>
        {/* checked in out of everyone holding a working ticket */}
        <ProgressRing value={event.checkedIn} max={event.confirmed} label="checked in" />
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

      <div className="actions dash-actions">
        {!event.ended && event.status !== 'DRAFT' && (
          <Link to={`/staff/checkin?event=${event.id}`} className="button">
            <QrCode size={18} aria-hidden="true" /> Check-in
          </Link>
        )}
        <Link to={`/staff/events/${event.id}/attendees`} className="button button-secondary">
          <UsersThree size={18} aria-hidden="true" /> Attendees
        </Link>
        {canEdit && (
          <button type="button" className="button-secondary" onClick={exportCsv} disabled={exporting}>
            <DownloadSimple size={18} aria-hidden="true" /> {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
        )}
        {canEdit && (
          <Link to={`/staff/events/${event.id}/edit`} className="button button-secondary">
            <PencilSimple size={18} aria-hidden="true" /> Edit
          </Link>
        )}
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
