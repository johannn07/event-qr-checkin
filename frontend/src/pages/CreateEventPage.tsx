import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, isUnauthorized } from '../api'

/**
 * <input type="datetime-local"> gives "2026-12-12T18:00" with no zone.
 * Events are in Manila, so attach +08:00 before sending to the API.
 */
function toManilaIso(local: string): string {
  return `${local}:00+08:00`
}

export default function CreateEventPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [venue, setVenue] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [capacity, setCapacity] = useState('30')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const cap = Number(capacity)
    if (!name.trim()) return setError('Enter an event name.')
    if (!startsAt) return setError('Pick a start date and time.')
    if (endsAt && endsAt <= startsAt) return setError('End time must be after the start time.')
    if (!Number.isInteger(cap) || cap <= 0) return setError('Capacity must be a whole number above 0.')

    setSubmitting(true)
    try {
      const event = await api.createEvent({
        name: name.trim(),
        description: description.trim() || null,
        venue: venue.trim() || null,
        startsAt: toManilaIso(startsAt),
        endsAt: endsAt ? toManilaIso(endsAt) : null,
        capacity: cap,
      })
      navigate(`/events/${event.id}`)
    } catch (err) {
      if (isUnauthorized(err)) {
        navigate('/staff/login', { state: { from: '/staff/events/new' } })
        return
      }
      setError(err instanceof Error ? err.message : 'Could not create the event.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="card" style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1>New event</h1>
      <p className="muted">Times are in Manila time (UTC+8).</p>
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="name">Name</label>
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
        <div className="row">
          <div className="field">
            <label htmlFor="startsAt">Starts</label>
            <input id="startsAt" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="endsAt">Ends <span className="muted">(optional)</span></label>
            <input id="endsAt" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
        </div>
        <div className="field" style={{ maxWidth: 200 }}>
          <label htmlFor="capacity">Capacity</label>
          <input id="capacity" type="number" min={1} step={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        </div>
        {error && <p className="alert alert-error">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Creating…' : 'Create event'}
        </button>
      </form>
    </section>
  )
}
