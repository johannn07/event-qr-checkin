import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type EventResponse } from '../api'
import { formatEventTime } from '../format'
import Capacity from '../components/Capacity'

export default function EventsPage() {
  const [events, setEvents] = useState<EventResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listEvents()
      .then(setEvents)
      .catch((err: Error) => setError(err.message))
  }, [])

  if (error) return <p className="alert alert-error">Could not load events: {error}</p>
  if (!events) return <p className="muted">Loading events…</p>

  return (
    <div className="stack">
      <h1>Upcoming events</h1>
      {events.length === 0 && <p className="muted">No events yet.</p>}
      {events.map((event) => (
        <Link
          key={event.id}
          to={`/events/${event.id}`}
          className={`card event-card${event.ended ? ' event-card-ended' : ''}`}
        >
          <div className="event-card-title">
            <h2>{event.name}</h2>
            {event.ended
              ? <span className="badge badge-neutral">Ended</span>
              : event.spotsLeft === 0 && <span className="badge badge-error">Full</span>}
          </div>
          <div className="meta">
            <span>{formatEventTime(event.startsAt, event.endsAt)}</span>
            {event.venue && <span>{event.venue}</span>}
          </div>
          <Capacity event={event} />
          {!event.ended && event.waitlisted > 0 && (
            <span className="muted" style={{ fontSize: '0.85rem' }}>{event.waitlisted} on the waitlist</span>
          )}
        </Link>
      ))}
    </div>
  )
}
