import { useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api, ApiError, type TicketResponse } from '../api'
import { formatDateTime, formatEventTime } from '../format'

type LocationState = { ticket?: TicketResponse; justRegistered?: boolean } | null

/**
 * /tickets        → "Find my ticket" form
 * /tickets/:code  → same form with the code filled in
 * Right after registering, the ticket arrives in router state, so it shows immediately.
 * Otherwise the attendee must prove it's theirs with code + email.
 */
export default function TicketPage() {
  const { code: codeParam = '' } = useParams()
  const location = useLocation()
  const state = location.state as LocationState

  const [ticket, setTicket] = useState<TicketResponse | null>(state?.ticket ?? null)

  if (ticket) {
    return <TicketView ticket={ticket} justRegistered={!!state?.justRegistered} />
  }
  return <LookupForm initialCode={codeParam} onFound={setTicket} />
}

function LookupForm({ initialCode, onFound }: { initialCode: string; onFound: (t: TicketResponse) => void }) {
  const [code, setCode] = useState(initialCode)
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      onFound(await api.lookupTicket(code.trim(), email.trim()))
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404
        ? 'Ticket not found. Check the ticket code and the email you registered with.'
        : 'Could not look up the ticket. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="card" style={{ maxWidth: 440, margin: '0 auto' }}>
      <h1>Find my ticket</h1>
      <p className="muted">Enter your ticket code and the email you registered with.</p>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="lookupCode">Ticket code</label>
          <input
            id="lookupCode"
            className="mono"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="lookupEmail">Email</label>
          <input
            id="lookupEmail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <button type="submit" disabled={submitting || !code.trim() || !email.trim()}>
          {submitting ? 'Looking up…' : 'Show my ticket'}
        </button>
      </form>
    </section>
  )
}

function TicketView({ ticket, justRegistered }: { ticket: TicketResponse; justRegistered: boolean }) {
  const [copied, setCopied] = useState(false)

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(ticket.ticketCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard blocked; the code is still visible to select by hand
    }
  }

  return (
    <div className="stack">
      {justRegistered && (
        <p className="alert alert-success no-print">
          You're registered! Save your ticket code — you can find this ticket again with the code and your email.
        </p>
      )}

      <section className="card ticket">
        <p className="muted" style={{ margin: 0 }}>Ticket for</p>
        <h1>{ticket.eventName}</h1>
        <p className="muted" style={{ margin: 0 }}>{formatEventTime(ticket.startsAt, ticket.endsAt)}</p>
        {ticket.venue && <p className="muted" style={{ margin: 0 }}>{ticket.venue}</p>}

        {/* The QR encodes only the ticket code; staff scan it or type it into the check-in page */}
        <div className="ticket-qr">
          <QRCodeSVG value={ticket.ticketCode} size={220} marginSize={0} />
        </div>

        <h2 style={{ marginBottom: 4 }}>{ticket.fullName}</h2>
        <p style={{ margin: '0 0 16px' }}>
          {ticket.checkedInAt
            ? <span className="badge badge-success">Checked in · {formatDateTime(ticket.checkedInAt)}</span>
            : <span className="badge badge-neutral">Not checked in yet</span>}
        </p>

        <p className="muted" style={{ margin: '0 0 4px', fontSize: '0.8rem' }}>Ticket code</p>
        <p className="ticket-code mono">{ticket.ticketCode}</p>
        <div className="no-print" style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button type="button" className="button-secondary" onClick={copyCode}>
            {copied ? 'Copied!' : 'Copy code'}
          </button>
          <button type="button" className="button-secondary" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </section>

      <p className="no-print" style={{ textAlign: 'center' }}>
        <Link to={`/events/${ticket.eventId}`}>Back to event</Link>
      </p>
    </div>
  )
}
