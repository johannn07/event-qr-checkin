import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { api, ApiError, type TicketResponse } from '../api'
import { formatDateTime } from '../format'

export default function TicketPage() {
  const { code = '' } = useParams()
  const location = useLocation()
  const justRegistered = (location.state as { justRegistered?: boolean } | null)?.justRegistered

  const [ticket, setTicket] = useState<TicketResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    api.getTicket(code)
      .then(setTicket)
      .catch((err: Error) =>
        setError(err instanceof ApiError && err.status === 404 ? 'Ticket not found.' : err.message))
  }, [code])

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard blocked; the code is still visible to select by hand
    }
  }

  if (error) return <p className="alert alert-error">{error} <Link to="/">Back to events</Link></p>
  if (!ticket) return <p className="muted">Loading ticket…</p>

  return (
    <div className="stack">
      {justRegistered && (
        <p className="alert alert-success no-print">
          You're registered! Save this page or take a screenshot — show the QR code at the door.
        </p>
      )}

      <section className="card ticket">
        <p className="muted" style={{ margin: 0 }}>Ticket for</p>
        <h1>{ticket.eventName}</h1>
        <p className="muted" style={{ margin: 0 }}>{formatDateTime(ticket.startsAt)}</p>

        {/* The QR encodes only the ticket code; staff paste or scan it into the check-in page */}
        <div className="ticket-qr">
          <QRCodeSVG value={ticket.ticketCode} size={220} marginSize={0} />
        </div>

        <h2 style={{ marginBottom: 4 }}>{ticket.fullName}</h2>
        <p style={{ margin: '0 0 16px' }}>
          {ticket.checkedInAt
            ? <span className="badge badge-success">Checked in · {formatDateTime(ticket.checkedInAt)}</span>
            : <span className="badge badge-neutral">Not checked in yet</span>}
        </p>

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
    </div>
  )
}
