import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError, isUnauthorized, type EventStatus } from '../api'
import { manilaIso, toManilaDateInput, toManilaTimeInput } from '../format'
import { ArrowLeft } from '@phosphor-icons/react'
import '../styles/staff.css'

const STATUS_HELP: Record<EventStatus, string> = {
  DRAFT: 'Hidden from attendees.',
  PUBLISHED: 'Listed and open for registration.',
  CLOSED: 'Not listed; no new registrations. Check-in still works.',
}

/**
 * /staff/events/new       → create
 * /staff/events/:id/edit  → edit (loads the event first)
 * Date and times are Manila time; the end time is on the same day as the start.
 */
export default function EventFormPage() {
  const { id } = useParams()
  const editing = !!id
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [venue, setVenue] = useState('')
  const [date, setDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [capacity, setCapacity] = useState('30')
  const [status, setStatus] = useState<EventStatus>('DRAFT')
  const [registered, setRegistered] = useState(0)

  const [loading, setLoading] = useState(editing)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!id) return
    api.getEvent(id)
      .then((ev) => {
        setName(ev.name)
        setDescription(ev.description ?? '')
        setVenue(ev.venue ?? '')
        setDate(toManilaDateInput(ev.startsAt))
        setStartTime(toManilaTimeInput(ev.startsAt))
        setEndTime(ev.endsAt ? toManilaTimeInput(ev.endsAt) : '')
        setCapacity(String(ev.capacity))
        setStatus(ev.status)
        setRegistered(ev.registered)
      })
      .catch((err: Error) =>
        setLoadError(err instanceof ApiError && err.status === 404 ? 'This event does not exist.' : err.message))
      .finally(() => setLoading(false))
  }, [id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    // Same rules as the server; the server checks again
    const cap = Number(capacity)
    if (!name.trim()) return setError('Enter an event title.')
    if (!date || !startTime || !endTime) return setError('Pick a date, start time and end time.')
    if (endTime <= startTime) return setError('End time must be after the start time.')
    if (!Number.isInteger(cap) || cap < 1) return setError('Capacity must be a whole number, at least 1.')
    if (editing && cap < registered) {
      return setError(`Capacity can't be lower than ${registered}: that many people are already registered.`)
    }

    const body = {
      name: name.trim(),
      description: description.trim() || null,
      venue: venue.trim() || null,
      startsAt: manilaIso(date, startTime),
      endsAt: manilaIso(date, endTime),
      capacity: cap,
      status,
    }

    setSubmitting(true)
    try {
      const saved = editing ? await api.updateEvent(id, body) : await api.createEvent(body)
      navigate('/staff/dashboard', { state: { saved: saved.name } })
    } catch (err) {
      if (isUnauthorized(err)) {
        navigate('/staff/login', { state: { from: editing ? `/staff/events/${id}/edit` : '/staff/events/new' } })
        return
      }
      setError(err instanceof Error ? err.message : 'Could not save the event.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadError) return <p className="alert alert-error">{loadError} <Link to="/staff/dashboard">Back to dashboard</Link></p>
  if (loading) return <p className="muted">Loading event…</p>

  return (
    <section className="card" style={{ maxWidth: 640, margin: '0 auto' }}>
      <Link to="/staff/dashboard" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Dashboard</Link>
      <h1 style={{ marginTop: 8 }}>{editing ? 'Edit event' : 'New event'}</h1>
      <p className="muted">Times are in Cebu time (Asia/Manila, UTC+8).</p>
      <form onSubmit={handleSubmit} noValidate className="stack">
        <div className="field">
          <label htmlFor="name">Title</label>
          <input id="name" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="venue">Venue <span className="muted">(optional)</span></label>
          <input id="venue" maxLength={200} value={venue} onChange={(e) => setVenue(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="description">Description <span className="muted">(optional)</span></label>
          <textarea id="description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="date">Date</label>
          <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="startTime">Start time</label>
            <input id="startTime" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="endTime">End time</label>
            <input id="endTime" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="capacity">Capacity</label>
            <input id="capacity" type="number" min={Math.max(1, registered)} step={1} value={capacity}
              onChange={(e) => setCapacity(e.target.value)} />
            {editing && registered > 0 && <span className="hint">{registered} already registered</span>}
          </div>
          <div className="field">
            <label htmlFor="status">Status</label>
            <select id="status" value={status} onChange={(e) => setStatus(e.target.value as EventStatus)}>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="CLOSED">Closed</option>
            </select>
            <span className="hint">{STATUS_HELP[status]}</span>
          </div>
        </div>
        {error && <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{error}</p>}
        <div>
          <button type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </section>
  )
}
