import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, CalendarBlank, CalendarPlus, MapPin, UsersThree } from '@phosphor-icons/react'
import { api, ApiError, type EventResponse } from '../api'
import { useAuth } from '../auth'
import { formatEventTime } from '../format'
import Capacity from '../components/Capacity'
import Countdown from '../components/Countdown'
import { downloadIcs } from '../calendar'
import '../styles/attendee.css'
import BackLink from '../components/BackLink'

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

  // The sticky register bar on phones hides itself while the form is on screen
  const formRef = useRef<HTMLElement>(null)
  const [formVisible, setFormVisible] = useState(false)
  useEffect(() => {
    const el = formRef.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setFormVisible(entry.isIntersecting), { threshold: 0.2 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [event])

  function goToForm() {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    document.getElementById('fullName')?.focus({ preventScroll: true })
  }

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
    <>
    <BackLink to="/" label="All events" />
    <div className={`grid-2 page-below-back${closedLabel ? '' : ' has-register-bar'}`}>
      <section className="card event-hero">
        <div className="event-hero-top">
          {closedLabel
            ? <span className="badge badge-error">{closedLabel}</span>
            : full && <span className="badge badge-error">Full</span>}
          {event.status === 'DRAFT' && <span className="badge badge-warning">Draft · only staff can see this</span>}
        </div>
        <h1>{event.name}</h1>
        <Countdown startsAt={event.startsAt} endsAt={event.endsAt} />
        <div className="meta">
          <span><CalendarBlank size={18} aria-hidden="true" />{formatEventTime(event.startsAt, event.endsAt)}</span>
          {event.venue && <span><MapPin size={18} aria-hidden="true" />{event.venue}</span>}
        </div>
        {event.description && <p>{event.description}</p>}
        <div>
          <Capacity event={event} />
          {event.waitlisted > 0 && <p className="muted" style={{ marginTop: 8 }}>{event.waitlisted} on the waitlist</p>}
        </div>
        <div className="event-hero-actions no-print">
          {!event.ended && (
            <button type="button" className="button-secondary" onClick={() => downloadIcs(event)}>
              <CalendarPlus size={18} aria-hidden="true" /> Add to calendar
            </button>
          )}
          {user && (
            <Link to={`/staff/events/${event.id}/attendees`} className="button button-secondary">
              <UsersThree size={18} aria-hidden="true" /> Attendee list
            </Link>
          )}
        </div>
      </section>

      {!closedLabel && (
        <div className="register-bar" data-hidden={formVisible} aria-hidden={formVisible}>
          <div className="register-bar-info">
            <strong>{full ? 'Event is full' : `${event.spotsLeft} spots left`}</strong>
            <span className="muted">{formatEventTime(event.startsAt, event.endsAt)}</span>
          </div>
          <button type="button" tabIndex={formVisible ? -1 : 0} onClick={goToForm}>
            {full ? 'Join waitlist' : 'Register'} <ArrowDown size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      <section className="card" ref={formRef}>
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
    </>
  )
}
