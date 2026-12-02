import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError, isUnauthorized, type EventResponse, type TicketResponse } from '../api'
import { formatDateTime, formatEventTime } from '../format'

// html5-qrcode is large; load it only when staff open the camera tab
const QrScanner = lazy(() => import('../components/QrScanner'))

type Result =
  | { kind: 'success'; ticket: TicketResponse }
  | { kind: 'already'; message: string }
  | { kind: 'notFound' }
  | { kind: 'error'; message: string }

/** Accepts a bare ticket code or a pasted ticket link (…/tickets/<code>). */
function extractTicketCode(input: string): string {
  const trimmed = input.trim()
  const match = trimmed.match(/\/tickets\/([^/?#\s]+)/)
  return match ? decodeURIComponent(match[1]) : trimmed
}

type Mode = 'camera' | 'manual'
const MODE_KEY = 'checkin-mode'

const EVENT_KEY = 'checkin-event'

function loadSaved(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // storage blocked (private mode); the choice just won't be remembered
  }
}

/** Saved event if it's still listed, else the first one open for check-in today, else the next upcoming. */
function pickDefaultEvent(events: EventResponse[]): number | null {
  const saved = Number(loadSaved(EVENT_KEY))
  if (events.some((e) => e.id === saved)) return saved
  return (events.find((e) => e.checkinOpen) ?? events[0])?.id ?? null
}

export default function CheckinPage() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<Mode>(() => (loadSaved(MODE_KEY) === 'camera' ? 'camera' : 'manual'))
  const [events, setEvents] = useState<EventResponse[] | null>(null)
  const [eventId, setEventId] = useState<number | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // The camera decodes ~10 frames a second, so the same QR arrives many times.
  // busyRef drops scans while a request is in flight; lastScanRef ignores the
  // ticket we just handled until a different QR is shown.
  const busyRef = useRef(false)
  const lastScanRef = useRef<string | null>(null)

  // Staff pick the event first; ended events are left out of the list
  useEffect(() => {
    api.listEvents()
      .then((all) => {
        const open = all.filter((e) => !e.ended)
        setEvents(open)
        setEventId(pickDefaultEvent(open))
      })
      .catch((err: Error) => setLoadError(err.message))
  }, [])

  const event = events?.find((e) => e.id === eventId) ?? null
  const canCheckIn = !!event?.checkinOpen

  async function checkIn(ticketCode: string): Promise<Result['kind'] | null> {
    if (!event) return null
    busyRef.current = true
    setSubmitting(true)
    try {
      const ticket = await api.checkIn(event.id, ticketCode)
      setResult({ kind: 'success', ticket })
      navigator.vibrate?.(120) // quick buzz on phones so staff don't have to look
      return 'success'
    } catch (err) {
      if (isUnauthorized(err)) {
        navigate('/staff/login', { state: { from: '/staff/checkin' } })
        return null
      }
      let next: Result
      if (err instanceof ApiError && err.status === 409) next = { kind: 'already', message: err.message }
      else if (err instanceof ApiError && err.status === 404) next = { kind: 'notFound' }
      else next = { kind: 'error', message: err instanceof Error ? err.message : 'Check-in failed.' }
      setResult(next)
      return next.kind
    } finally {
      busyRef.current = false
      setSubmitting(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const ticketCode = extractTicketCode(code)
    if (!ticketCode) return
    await checkIn(ticketCode)
    // ready for the next person in line
    setCode('')
    inputRef.current?.focus()
  }

  async function handleScan(text: string) {
    const ticketCode = extractTicketCode(text)
    if (!ticketCode || busyRef.current || ticketCode === lastScanRef.current) return
    lastScanRef.current = ticketCode
    const kind = await checkIn(ticketCode)
    // network/server error: let the same QR be retried by holding it up again
    if (kind === 'error' || kind === null) lastScanRef.current = null
  }

  function switchMode(next: Mode) {
    setMode(next)
    setResult(null)
    lastScanRef.current = null
    save(MODE_KEY, next)
  }

  function switchEvent(id: number) {
    setEventId(id)
    setResult(null)
    lastScanRef.current = null
    save(EVENT_KEY, String(id))
  }

  if (loadError) return <p className="alert alert-error">Could not load events: {loadError}</p>
  if (!events) return <p className="muted">Loading events…</p>

  return (
    <div className="stack" style={{ maxWidth: 560, margin: '0 auto' }}>
      <h1>Check-in</h1>

      <section className="card stack">
        <div className="field">
          <label htmlFor="checkinEvent">Event</label>
          <select
            id="checkinEvent"
            value={eventId ?? ''}
            onChange={(e) => switchEvent(Number(e.target.value))}
            disabled={events.length === 0}
          >
            {events.length === 0 && <option value="">No upcoming events</option>}
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
          {event && <span className="hint">{formatEventTime(event.startsAt, event.endsAt)}{event.venue && ` · ${event.venue}`}</span>}
        </div>
        {event && !canCheckIn && (
          <p className="alert alert-warning" style={{ margin: 0 }}>
            Check-in for this event opens on the event day.
          </p>
        )}
      </section>

      <div className="segmented" role="tablist" aria-label="Check-in method">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'camera'}
          className={mode === 'camera' ? 'active' : ''}
          onClick={() => switchMode('camera')}
        >
          Scan QR
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'manual'}
          className={mode === 'manual' ? 'active' : ''}
          onClick={() => switchMode('manual')}
        >
          Type code
        </button>
      </div>

      <section className="card">
        {!canCheckIn ? (
          <p className="muted" style={{ margin: 0, textAlign: 'center' }}>Choose an event that is open for check-in.</p>
        ) : mode === 'camera' ? (
          <>
            <Suspense fallback={<p className="muted scanner-status">Loading scanner…</p>}>
              <QrScanner onScan={handleScan} />
            </Suspense>
            <p className="muted" style={{ margin: '12px 0 0', textAlign: 'center' }}>
              {submitting ? 'Checking…' : 'Hold the ticket QR inside the box.'}
            </p>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="ticketCode">Ticket code</label>
              <input
                id="ticketCode"
                ref={inputRef}
                className="mono"
                autoFocus
                autoComplete="off"
                spellCheck={false}
                placeholder="Paste or type the code under the QR"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <button type="submit" disabled={submitting || !code.trim()}>
              {submitting ? 'Checking…' : 'Check in'}
            </button>
          </form>
        )}
      </section>

      {result && <ResultCard result={result} />}
    </div>
  )
}

function ResultCard({ result }: { result: Result }) {
  switch (result.kind) {
    case 'success':
      return (
        <section className="card alert-success result" role="status">
          <p className="result-title">✓ Checked in</p>
          <p style={{ fontSize: '1.25rem', margin: '8px 0 0' }}>{result.ticket.fullName}</p>
          <p className="muted" style={{ margin: 0 }}>
            {result.ticket.checkedInAt && formatDateTime(result.ticket.checkedInAt)}
          </p>
        </section>
      )
    case 'already':
      return (
        <section className="card alert-warning result" role="alert">
          <p className="result-title">! Already checked in</p>
          <p style={{ margin: '8px 0 0' }}>{result.message}</p>
        </section>
      )
    case 'notFound':
      return (
        <section className="card alert-error result" role="alert">
          <p className="result-title">✗ Invalid ticket</p>
          <p style={{ margin: '8px 0 0' }}>This code doesn't exist or belongs to a different event.</p>
        </section>
      )
    case 'error':
      return <p className="alert alert-error" role="alert">{result.message}</p>
  }
}
