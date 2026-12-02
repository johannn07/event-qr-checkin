import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError, type EventResponse } from '../api'
import { useAuth } from '../auth'
import { formatEventTime } from '../format'
import Capacity from '../components/Capacity'

// Same rules as RegisterRequest on the backend
const MOBILE_PATTERN = /^09\d{9}$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type FieldErrors = Partial<Record<'fullName' | 'email' | 'mobile', string>>

function validate(fullName: string, email: string, mobile: string): FieldErrors {
  const errors: FieldErrors = {}
  if (!fullName.trim()) errors.fullName = 'Enter your full name.'
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.'
  if (!MOBILE_PATTERN.test(mobile.trim())) errors.mobile = 'Must be 11 digits starting with 09.'
  return errors
}

export default function EventPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [event, setEvent] = useState<EventResponse | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const full = !!event && event.spotsLeft === 0

  useEffect(() => {
    api.getEvent(id)
      .then(setEvent)
      .catch((err: Error) =>
        setLoadError(err instanceof ApiError && err.status === 404 ? 'This event does not exist.' : err.message))
  }, [id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const joinWaitlist = full
    setSubmitError(null)

    const errors = validate(fullName, email, mobile)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const ticket = await api.register(id, {
        fullName: fullName.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        waitlist: joinWaitlist,
      })
      // the email lets the attendee cancel from the ticket page without typing it again
      navigate(`/tickets/${ticket.ticketCode}`, { state: { ticket, email: email.trim(), justRegistered: true } })
    } catch (err) {
      // 409 = duplicate email, event full, or closed; the backend message says which
      setSubmitError(err instanceof Error ? err.message : 'Registration failed.')
      if (err instanceof ApiError && err.status === 409) {
        api.getEvent(id).then(setEvent).catch(() => {}) // refresh spots left
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loadError) return <p className="alert alert-error">{loadError} <Link to="/">Back to events</Link></p>
  if (!event) return <p className="muted">Loading event…</p>

  // Ended wins over Closed: an old event should just say "Ended".
  // A full event is NOT closed: attendees can join the waitlist instead.
  const closedLabel = event.ended ? 'Ended' : event.status === 'CLOSED' ? 'Registration closed' : null

  return (
    <div className="grid-2">
      <section className="card">
        <h1>{event.name}</h1>
        {closedLabel
          ? <span className="badge badge-error">{closedLabel}</span>
          : full && <span className="badge badge-error">Full</span>}
        {event.status === 'DRAFT' && <span className="badge badge-warning" style={{ marginLeft: 8 }}>Draft · only staff can see this</span>}
        <div className="meta">
          <span>{formatEventTime(event.startsAt, event.endsAt)}</span>
          {event.venue && <span>{event.venue}</span>}
        </div>
        {event.description && <p>{event.description}</p>}
        <Capacity event={event} />
        {event.waitlisted > 0 && <p className="muted" style={{ margin: '8px 0 0' }}>{event.waitlisted} on the waitlist</p>}
        {user && (
          <p className="no-print">
            <Link to={`/staff/events/${event.id}/attendees`}>View attendee list →</Link>
          </p>
        )}
      </section>

      <section className="card">
        <h2>{full && !closedLabel ? 'Join the waitlist' : 'Register'}</h2>
        {closedLabel && (
          <p className="alert alert-warning">
            {event.ended ? 'This event has ended.' : 'This event is closed.'} Registration is closed.
          </p>
        )}
        {full && !closedLabel && (
          <p className="alert alert-warning">
            This event is full. Join the waitlist and staff will confirm you if a spot opens.
            You won't get a working ticket until then.
          </p>
        )}
        <form onSubmit={handleSubmit} noValidate>
          {/* fieldset disabled turns off every input at once when the event is closed */}
          <fieldset className="fieldset" disabled={!!closedLabel}>
            <div className="field">
              <label htmlFor="fullName">Full name</label>
              <input
                id="fullName"
                autoComplete="name"
                maxLength={150}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-invalid={!!fieldErrors.fullName}
              />
              {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
            </div>

            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!fieldErrors.email}
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </div>

            <div className="field">
              <label htmlFor="mobile">Mobile number</label>
              <input
                id="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="09XXXXXXXXX"
                maxLength={11}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                aria-invalid={!!fieldErrors.mobile}
              />
              {fieldErrors.mobile
                ? <span className="field-error">{fieldErrors.mobile}</span>
                : <span className="hint">11 digits, starts with 09</span>}
            </div>
          </fieldset>

          {submitError && <p className="alert alert-error">{submitError}</p>}

          <button type="submit" disabled={submitting || !!closedLabel}>
            {closedLabel ?? (submitting ? 'Sending…' : full ? 'Join the waitlist' : 'Get my ticket')}
          </button>
        </form>
      </section>
    </div>
  )
}
