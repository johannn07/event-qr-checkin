import { lazy, Suspense, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError, isUnauthorized, type TicketResponse } from '../api'
import { formatDateTime } from '../format'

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

function loadMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'camera' ? 'camera' : 'manual'
  } catch {
    return 'manual'
  }
}

export default function CheckinPage() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<Mode>(loadMode)
  const [code, setCode] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // The camera decodes ~10 frames a second, so the same QR arrives many times.
  // busyRef drops scans while a request is in flight; lastScanRef ignores the
  // ticket we just handled until a different QR is shown.
  const busyRef = useRef(false)
  const lastScanRef = useRef<string | null>(null)

  async function checkIn(ticketCode: string): Promise<Result['kind'] | null> {
    busyRef.current = true
    setSubmitting(true)
    try {
      const ticket = await api.checkIn(ticketCode)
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
    try {
      localStorage.setItem(MODE_KEY, next)
    } catch {
      // storage blocked (private mode); the choice just won't be remembered
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 560, margin: '0 auto' }}>
      <h1>Check-in</h1>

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
        {mode === 'camera' ? (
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
            {result.ticket.eventName} · {result.ticket.checkedInAt && formatDateTime(result.ticket.checkedInAt)}
          </p>
        </section>
      )
    case 'already':
      return (
        <section className="card alert-warning result" role="alert">
          <p className="result-title">Already checked in</p>
          <p style={{ margin: '8px 0 0' }}>{result.message}</p>
        </section>
      )
    case 'notFound':
      return (
        <section className="card alert-error result" role="alert">
          <p className="result-title">✗ Ticket not found</p>
          <p style={{ margin: '8px 0 0' }}>Check the code and try again.</p>
        </section>
      )
    case 'error':
      return <p className="alert alert-error" role="alert">{result.message}</p>
  }
}
