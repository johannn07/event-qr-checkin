import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from '@phosphor-icons/react'
import { api, type EventResponse } from '../api'
import { dateParts, formatEventTime } from '../format'
import Capacity from '../components/Capacity'
import '../styles/attendee.css'

export default function EventsPage() {
  const [events, setEvents] = useState<EventResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listEvents()
      .then(setEvents)
      .catch((err: Error) => setError(err.message))
  }, [])

  if (error) return <p className="alert alert-error">Could not load events: {error}</p>

  return (
    <div className="stack">
      <header className="page-head">
        <span className="eyebrow">Cebu · Asia/Manila time</span>
        <h1>Upcoming events</h1>
        <p className="muted">Pick an event, register, and you'll get a QR ticket to show at the door.</p>
      </header>

      {!events && <EventSkeleton />}
      {events && events.length === 0 && (
        <section className="card empty">
          <h2>No events yet</h2>
          <p className="muted">When an organizer publishes an event, it will show up here.</p>
        </section>
      )}
      {events?.map((event) => {
        const { month, day } = dateParts(event.startsAt)
        return (
          <Link
            key={event.id}
            to={`/events/${event.id}`}
            className={`card event-card${event.ended ? ' event-card-ended' : ''}`}
          >
            <div className="date-tile" aria-hidden="true">
              <span className="date-tile-month">{month}</span>
              <span className="date-tile-day">{day}</span>
            </div>
            <div className="event-card-body">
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
              {!event.ended && (
                <span className="event-card-cta">
                  {event.spotsLeft === 0 ? 'Join the waitlist' : 'Register'} <ArrowRight size={16} aria-hidden="true" />
                </span>
              )}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

/** Placeholder shaped like an event card while the list loads. */
function EventSkeleton() {
  return (
    <div className="card event-card" aria-busy="true" aria-label="Loading events">
      <div className="date-tile skeleton" />
      <div className="event-card-body" style={{ gap: 12 }}>
        <div className="skeleton skeleton-line" style={{ width: '55%', height: 18 }} />
        <div className="skeleton skeleton-line" style={{ width: '70%' }} />
        <div className="skeleton skeleton-line" style={{ width: '35%' }} />
        <div className="skeleton skeleton-line" style={{ width: '100%', height: 6, marginTop: 8 }} />
      </div>
    </div>
  )
}
