import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, isUnauthorized, type AuditAction, type AuditLogResponse, type DashboardEventResponse } from '../api'
import { formatDateTime } from '../format'
import BackLink from '../components/BackLink'
import '../styles/staff.css'

const ACTIONS: Record<AuditAction, { label: string; className: string }> = {
  EVENT_CREATED: { label: 'Event created', className: 'badge-neutral' },
  EVENT_UPDATED: { label: 'Event edited', className: 'badge-neutral' },
  REGISTRATION_CANCELLED: { label: 'Registration cancelled', className: 'badge-error' },
  WAITLIST_PROMOTED: { label: 'Waitlist promotion', className: 'badge-success' },
  CHECKED_IN: { label: 'Check-in', className: 'badge-success' },
  CHECK_IN_UNDONE: { label: 'Check-in undone', className: 'badge-warning' },
  STAFF_CREATED: { label: 'Staff account created', className: 'badge-neutral' },
}

/** Organizer only: who did what, and when (newest first). */
export default function AuditLogPage() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<DashboardEventResponse[]>([])
  const [eventId, setEventId] = useState<number | null>(null)
  const [rows, setRows] = useState<AuditLogResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const onError = useCallback((err: Error) => {
    if (isUnauthorized(err)) {
      navigate('/staff/login', { state: { from: '/staff/audit' } })
      return
    }
    setError(err.message)
  }, [navigate])

  useEffect(() => {
    api.dashboard().then(setEvents).catch(onError)
  }, [onError])

  const load = useCallback(() => {
    api.auditLogs(eventId ?? undefined)
      .then((list) => {
        setRows(list)
        setError(null)
      })
      .catch(onError)
  }, [eventId, onError])

  useEffect(load, [load])

  return (
    <div className="stack">
      <div>
        <BackLink to="/staff/dashboard" label="Dashboard" />
        <h1 style={{ marginTop: 8, marginBottom: 4 }}>Audit log</h1>
        <p className="muted" style={{ margin: 0 }}>
          Event changes, cancellations, waitlist promotions, check-ins and undos. Newest first, Cebu time.
        </p>
      </div>

      <section className="card">
        <div className="toolbar">
          <select
            aria-label="Filter by event"
            value={eventId ?? ''}
            onChange={(e) => setEventId(e.target.value ? Number(e.target.value) : null)}
            style={{ flex: 1, minWidth: 200 }}
          >
            <option value="">All events</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
          <button type="button" className="button-secondary" onClick={load}>Refresh</button>
        </div>

        {error && <p className="alert alert-error" role="alert">Could not load the audit log: {error}</p>}
        {!rows && !error && <p className="muted">Loading…</p>}
        {rows && rows.length === 0 && <p className="muted">Nothing recorded yet.</p>}
        {rows && rows.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>What</th>
                  <th>Event</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="muted" style={{ whiteSpace: 'nowrap' }}>{formatDateTime(r.createdAt)}</td>
                    <td>
                      <div className="status-cell">
                        {r.actor ? <span>{r.actor}</span> : <span className="muted">Attendee</span>}
                        {r.actorRole && (
                          <span className="muted status-detail">{r.actorRole === 'ORGANIZER' ? 'organizer' : 'door staff'}</span>
                        )}
                      </div>
                    </td>
                    <td><span className={`badge ${ACTIONS[r.action].className}`}>{ACTIONS[r.action].label}</span></td>
                    <td>
                      {r.eventId
                        ? <Link to={`/staff/events/${r.eventId}/attendees`}>{r.eventName}</Link>
                        : <span className="muted">—</span>}
                    </td>
                    <td>{r.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
