import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, ApiError, isUnauthorized, type TicketResponse } from '../api'
import { formatDateTime } from '../format'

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

export default function CheckinPage() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const ticketCode = extractTicketCode(code)
    if (!ticketCode) return

    setSubmitting(true)
    try {
      const ticket = await api.checkIn(ticketCode)
      setResult({ kind: 'success', ticket })
    } catch (err) {
      if (isUnauthorized(err)) {
        navigate('/staff/login', { state: { from: '/staff/checkin' } })
        return
      }
      if (err instanceof ApiError && err.status === 409) setResult({ kind: 'already', message: err.message })
      else if (err instanceof ApiError && err.status === 404) setResult({ kind: 'notFound' })
      else setResult({ kind: 'error', message: err instanceof Error ? err.message : 'Check-in failed.' })
    } finally {
      setSubmitting(false)
      // ready for the next person in line
      setCode('')
      inputRef.current?.focus()
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 560, margin: '0 auto' }}>
      <h1>Check-in</h1>
      <section className="card">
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
