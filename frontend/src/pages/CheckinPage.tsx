import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, ApiError, isRateLimited, isUnauthorized, type DashboardEventResponse, type TicketResponse } from '../api'
import { formatDateTime, formatEventTime } from '../format'

// html5-qrcode is large; load it only when staff open the camera tab
const QrScanner = lazy(() => import('../components/QrScanner'))

type Result =
  | { kind: 'success'; ticket: TicketResponse }
  | { kind: 'already'; message: string }
  /** 422: waitlisted ("On waitlist — not confirmed") or cancelled */
  | { kind: 'rejected'; message: string }
  | { kind: 'notFound' }
  | { kind: 'undone'; name: string }
  /** 429: this device sent too many check-ins in a minute */
  | { kind: 'rateLimited'; message: string }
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

/** ?event= from the dashboard, else the saved event, else the first one open for check-in today, else the next upcoming. */
function pickDefaultEvent(events: DashboardEventResponse[], fromUrl: number): number | null {
  if (events.some((e) => e.id === fromUrl)) return fromUrl
  const saved = Number(loadSaved(EVENT_KEY))
  if (events.some((e) => e.id === saved)) return saved
  return (events.find((e) => e.checkinOpen) ?? events[0])?.id ?? null
}

export default function CheckinPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<Mode>(() => (loadSaved(MODE_KEY) === 'camera' ? 'camera' : 'manual'))
  const [events, setEvents] = useState<DashboardEventResponse[] | null>(null)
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
  // after a 429, camera scans are ignored until this time (ms) so we don't keep hitting the limit
  const pausedUntilRef = useRef(0)

  // Staff pick the event first; ended and draft events are left out (closed events still check in)
  const eventFromUrl = Number(searchParams.get('event'))
  useEffect(() => {
    api.dashboard()
      .then((all) => {
        const open = all.filter((e) => !e.ended && e.status !== 'DRAFT')
        setEvents(open)
        setEventId(pickDefaultEvent(open, eventFromUrl))
      })
      .catch((err: Error) => {
        if (isUnauthorized(err)) {
          navigate('/staff/login', { state: { from: '/staff/checkin' } })
          return
        }
        setLoadError(err.message)
      })
  }, [eventFromUrl, navigate])

  const event = events?.find((e) => e.id === eventId) ?? null
  const canCheckIn = !!event?.checkinOpen

  // Live "18 / 25 checked in": refreshed after every check-in or undo, and every 15 s for other staff devices
  const [counts, setCounts] = useState<DashboardEventResponse | null>(null)
  const refreshCounts = useCallback(() => {
    if (eventId === null) return
    api.dashboardEvent(eventId).then(setCounts).catch(() => {})
  }, [eventId])
  useEffect(() => {
    refreshCounts()
    const timer = setInterval(refreshCounts, 15000)
    return () => clearInterval(timer)
  }, [refreshCounts])
  const liveCounts = counts?.id === eventId ? counts : null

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
      else if (err instanceof ApiError && err.status === 422) next = { kind: 'rejected', message: err.message }
      else if (err instanceof ApiError && err.status === 404) next = { kind: 'notFound' }
      else if (isRateLimited(err)) {
        next = { kind: 'rateLimited', message: err.message }
        pausedUntilRef.current = Date.now() + (err.retryAfter ?? 30) * 1000
      }
      else next = { kind: 'error', message: err instanceof Error ? err.message : 'Check-in failed.' }
      setResult(next)
      return next.kind
    } finally {
      busyRef.current = false
      setSubmitting(false)
      refreshCounts()
    }
  }

  async function undo(ticket: TicketResponse) {
    if (!event) return
    try {
      await api.undoCheckIn(event.id, ticket.ticketCode)
      setResult({ kind: 'undone', name: ticket.fullName })
      lastScanRef.current = null // the same QR can be scanned again
    } catch (err) {
      if (isUnauthorized(err)) {
        navigate('/staff/login', { state: { from: '/staff/checkin' } })
        return
      }
      setResult({ kind: 'error', message: err instanceof Error ? err.message : 'Could not undo the check-in.' })
    } finally {
      refreshCounts()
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
    if (Date.now() < pausedUntilRef.current) return
    lastScanRef.current = ticketCode
    const kind = await checkIn(ticketCode)
    // network/server error or rate limit: let the same QR be retried by holding it up again
    if (kind === 'error' || kind === 'rateLimited' || kind === null) lastScanRef.current = null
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
        {liveCounts && (
          <p className="live-counter" aria-live="polite">
            <strong>{liveCounts.checkedIn} / {liveCounts.confirmed}</strong> checked in
          </p>
        )}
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

      {result && <ResultCard result={result} onUndo={undo} />}
    </div>
  )
}

function ResultCard({ result, onUndo }: { result: Result; onUndo: (ticket: TicketResponse) => void }) {
  switch (result.kind) {
    case 'success':
      return (
        <section className="card alert-success result" role="status">
          <p className="result-title">✓ Checked in</p>
          <p style={{ fontSize: '1.25rem', margin: '8px 0 0' }}>{result.ticket.fullName}</p>
          <p className="muted" style={{ margin: 0 }}>
            {result.ticket.checkedInAt && formatDateTime(result.ticket.checkedInAt)}
          </p>
          <button type="button" className="button-secondary button-small" style={{ marginTop: 12 }}
            onClick={() => onUndo(result.ticket)}>
            Undo check-in
          </button>
        </section>
      )
    case 'already':
      return (
        <section className="card alert-warning result" role="alert">
          <p className="result-title">! Already checked in</p>
          <p style={{ margin: '8px 0 0' }}>{result.message}</p>
        </section>
      )
    case 'rejected':
      return (
        <section className="card alert-error result" role="alert">
          <p className="result-title">✗ {result.message}</p>
          <p style={{ margin: '8px 0 0' }}>Do not let this ticket in.</p>
        </section>
      )
    case 'undone':
      return (
        <p className="alert alert-warning" role="status">
          Check-in undone for {result.name}. Their ticket can be checked in again.
        </p>
      )
    case 'notFound':
      return (
        <section className="card alert-error result" role="alert">
          <p className="result-title">✗ Invalid ticket</p>
          <p style={{ margin: '8px 0 0' }}>This code doesn't exist or belongs to a different event.</p>
        </section>
      )
    case 'rateLimited':
      return (
        <section className="card alert-warning result" role="alert">
          <p className="result-title">Slow down</p>
          <p style={{ margin: '8px 0 0' }}>{result.message}</p>
          <p className="muted" style={{ margin: '4px 0 0' }}>Nobody was checked in. Scan the ticket again after the wait.</p>
        </section>
      )
    case 'error':
      return <p className="alert alert-error" role="alert">{result.message}</p>
  }
}
