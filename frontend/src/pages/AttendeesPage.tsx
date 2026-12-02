import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError, isUnauthorized, type AttendeeResponse, type EventResponse } from '../api'
import { formatDateTime, formatTime } from '../format'

export default function AttendeesPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [event, setEvent] = useState<EventResponse | null>(null)
  const [attendees, setAttendees] = useState<AttendeeResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    Promise.all([api.getEvent(id), api.listAttendees(id)])
      .then(([ev, list]) => {
        setEvent(ev)
        setAttendees(list)
        setError(null)
      })
      .catch((err: Error) => {
        if (isUnauthorized(err)) {
          navigate('/staff/login', { state: { from: `/staff/events/${id}/attendees` } })
          return
        }
        setError(err instanceof ApiError && err.status === 404 ? 'This event does not exist.' : err.message)
      })
  }, [id, navigate])

  useEffect(load, [load])

  if (error) return <p className="alert alert-error">{error}</p>
  if (!event || !attendees) return <p className="muted">Loading attendees…</p>

  const checkedIn = attendees.filter((a) => a.checkedInAt).length

  return (
    <div className="stack">
      <div>
        <Link to={`/events/${event.id}`} className="muted">← {event.name}</Link>
        <h1 style={{ marginTop: 8 }}>Attendees</h1>
      </div>

      <section className="card">
        <div className="toolbar">
          <span>
            <strong>{checkedIn}</strong> of <strong>{attendees.length}</strong> checked in
            <span className="muted"> · capacity {event.capacity}</span>
          </span>
          <button type="button" className="button-secondary" onClick={load}>Refresh</button>
        </div>

        {attendees.length === 0 ? (
          <p className="muted">No one has registered yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>Registered</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {attendees.map((a, i) => (
                  <tr key={a.ticketCode}>
                    <td className="muted">{i + 1}</td>
                    <td>{a.fullName}</td>
                    <td>{a.email}</td>
                    <td className="mono">{a.mobile}</td>
                    <td className="muted">{formatDateTime(a.createdAt)}</td>
                    <td>
                      {a.checkedInAt
                        ? <span className="badge badge-success">In · {formatTime(a.checkedInAt)}</span>
                        : <span className="badge badge-neutral">Not yet</span>}
                    </td>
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
