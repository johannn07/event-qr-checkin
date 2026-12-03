import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowLeft, CalendarPlus, Check, Copy, DownloadSimple, Printer } from '@phosphor-icons/react'
import { downloadIcs } from '../calendar'
import { downloadTicketImage } from '../ticketImage'
import '../styles/attendee.css'
import { api, ApiError, isRateLimited, type TicketResponse } from '../api'
import { formatDateTime, formatEventTime } from '../format'
import { useConfirm } from '../hooks/useConfirm'
import '../styles/staff.css'

type LocationState = { ticket?: TicketResponse; email?: string; justRegistered?: boolean } | null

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
  // code + email proves the ticket is theirs; kept so they can cancel without retyping
  const [email, setEmail] = useState(state?.email ?? '')

  if (ticket) {
    return (
      <TicketView
        ticket={ticket}
        email={email}
        justRegistered={!!state?.justRegistered}
        onChange={setTicket}
      />
    )
  }
  return (
    <LookupForm
      initialCode={codeParam}
      onFound={(t, e) => {
        setEmail(e)
        setTicket(t)
      }}
    />
  )
}

function LookupForm({ initialCode, onFound }: { initialCode: string; onFound: (t: TicketResponse, email: string) => void }) {
  const [code, setCode] = useState(initialCode)
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      onFound(await api.lookupTicket(code.trim(), email.trim()), email.trim())
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404
        ? 'Ticket not found. Check the ticket code and the email you registered with.'
        : isRateLimited(err)
          ? err.message // "Too many ticket lookups from this device. Please wait 42 seconds…"
          : 'Could not look up the ticket. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="card" style={{ maxWidth: 440, margin: '0 auto' }}>
      <h1>Find my ticket</h1>
      <p className="muted">Enter your ticket code and the email you registered with. You can also cancel your registration from here.</p>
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

function TicketView({ ticket, email, justRegistered, onChange }: {
  ticket: TicketResponse
  email: string
  justRegistered: boolean
  onChange: (t: TicketResponse) => void
}) {
  const [copied, setCopied] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [confirm, confirmDialog] = useConfirm()

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(ticket.ticketCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard blocked; the code is still visible to select by hand
    }
  }

  async function cancel() {
    const waitlisted = ticket.status === 'WAITLISTED'
    const ok = await confirm({
      title: waitlisted ? 'Leave the waitlist?' : 'Cancel your registration?',
      body: `${waitlisted ? 'You lose your place on the waitlist' : 'Your ticket stops working and your spot goes to the next person'} for ${ticket.eventName}. This cannot be undone.`,
      confirmLabel: waitlisted ? 'Leave the waitlist' : 'Cancel registration',
      cancelLabel: waitlisted ? 'Stay on the waitlist' : 'Keep my ticket',
      danger: true,
    })
    if (!ok) return
    setCancelling(true)
    setCancelError(null)
    try {
      onChange(await api.cancelTicket(ticket.ticketCode, email))
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Could not cancel. Please try again.')
    } finally {
      setCancelling(false)
    }
  }

  const qrRef = useRef<HTMLDivElement>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  async function saveImage() {
    const svg = qrRef.current?.querySelector('svg')
    if (!svg) return
    setSaving(true)
    setSaveError(null)
    try {
      await downloadTicketImage(svg, {
        ticketCode: ticket.ticketCode,
        fullName: ticket.fullName,
        eventName: ticket.eventName,
        when: formatEventTime(ticket.startsAt, ticket.endsAt),
        venue: ticket.venue,
      })
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save the image.')
    } finally {
      setSaving(false)
    }
  }

  // Only a confirmed or checked-in ticket gets a QR; waitlisted and cancelled tickets can't be scanned in
  const hasQr = ticket.status === 'CONFIRMED' || ticket.status === 'CHECKED_IN'
  const canCancel = (ticket.status === 'CONFIRMED' || ticket.status === 'WAITLISTED') && !!email

  return (
    <div className="stack">
      {justRegistered && ticket.status === 'CONFIRMED' && (
        <p className="alert alert-success no-print">
          You're registered! Save your ticket code — you can find this ticket again with the code and your email.
        </p>
      )}
      {justRegistered && ticket.status === 'WAITLISTED' && (
        <p className="alert alert-warning no-print">
          You're on the waitlist. Save your ticket code to check your position later.
        </p>
      )}

      <section className="card ticket">
        <p className="muted" style={{ margin: 0 }}>{hasQr ? 'Ticket for' : 'Registration for'}</p>
        <h1>{ticket.eventName}</h1>
        <p className="muted" style={{ margin: 0 }}>{formatEventTime(ticket.startsAt, ticket.endsAt)}</p>
        {ticket.venue && <p className="muted" style={{ margin: 0 }}>{ticket.venue}</p>}

        {hasQr ? (
          // The QR encodes only the ticket code; staff scan it or type it into the check-in page
          <div className="ticket-qr" ref={qrRef}>
            <QRCodeSVG value={ticket.ticketCode} size={220} marginSize={0} />
          </div>
        ) : ticket.status === 'WAITLISTED' ? (
          <div className="ticket-state alert alert-warning">
            <p className="result-title">You are #{ticket.waitlistPosition} on the waitlist</p>
            <p style={{ margin: '4px 0 0' }}>
              Not confirmed yet, so there is no ticket QR. If a spot opens, staff will confirm you and your QR appears here.
            </p>
          </div>
        ) : (
          <div className="ticket-state alert alert-error">
            <p className="result-title">Cancelled</p>
            <p style={{ margin: '4px 0 0' }}>This registration was cancelled and can't be used to check in.</p>
          </div>
        )}

        <div className="ticket-tear" aria-hidden="true" />
        <h2 style={{ marginBottom: 4 }}>{ticket.fullName}</h2>
        {hasQr && (
          <p style={{ margin: '0 0 16px' }}>
            {ticket.checkedInAt
              ? <span className="badge badge-success">Checked in · {formatDateTime(ticket.checkedInAt)}</span>
              : <span className="badge badge-neutral">Confirmed · not checked in yet</span>}
          </p>
        )}

        <p className="muted" style={{ margin: '0 0 4px', fontSize: '0.8rem' }}>Ticket code</p>
        <p className="ticket-code mono">{ticket.ticketCode}</p>
        <div className="no-print ticket-actions">
          <button type="button" className={`button-secondary${copied ? ' copied' : ''}`} onClick={copyCode}>
            {copied
              ? <><Check size={18} weight="bold" aria-hidden="true" /> Copied</>
              : <><Copy size={18} aria-hidden="true" /> Copy code</>}
          </button>
          {hasQr && (
            <button type="button" className="button-secondary" onClick={saveImage} disabled={saving}>
              <DownloadSimple size={18} aria-hidden="true" /> {saving ? 'Saving…' : 'Save as image'}
            </button>
          )}
          {ticket.status !== 'CANCELLED' && (
            <button
              type="button"
              className="button-secondary"
              onClick={() => downloadIcs({ id: ticket.eventId, name: ticket.eventName, venue: ticket.venue, startsAt: ticket.startsAt, endsAt: ticket.endsAt })}
            >
              <CalendarPlus size={18} aria-hidden="true" /> Add to calendar
            </button>
          )}
          {hasQr && (
            <button type="button" className="button-secondary" onClick={() => window.print()}>
              <Printer size={18} aria-hidden="true" /> Print
            </button>
          )}
        </div>
        {saveError && <p className="alert alert-error no-print" role="alert" style={{ marginTop: 12 }}>{saveError}</p>}
      </section>

      {canCancel && (
        <section className="card no-print" style={{ maxWidth: 420, margin: '0 auto', width: '100%' }}>
          <h2>Can't make it?</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {ticket.status === 'WAITLISTED'
              ? 'Leave the waitlist so the next person moves up.'
              : 'Cancel your registration to free your spot for someone on the waitlist.'}
          </p>
          {cancelError && <p className="alert alert-error" role="alert">{cancelError}</p>}
          <button type="button" className="button-danger" onClick={cancel} disabled={cancelling}>
            {cancelling ? 'Cancelling…' : ticket.status === 'WAITLISTED' ? 'Leave the waitlist' : 'Cancel registration'}
          </button>
          {confirmDialog}
        </section>
      )}

      <p className="no-print" style={{ textAlign: 'center' }}>
        <Link to={`/events/${ticket.eventId}`} className="icon-inline"><ArrowLeft size={16} aria-hidden="true" /> Back to event</Link>
      </p>
    </div>
  )
}
