import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError, isUnauthorized, type AttendeeResponse, type EventResponse } from '../api'
import { formatDateTime, formatTime } from '../format'
import { RegistrationBadge } from '../components/StatusBadge'
import { useAuth } from '../auth'
import {
  ArrowClockwise, ArrowCounterClockwise, ArrowLeft, DownloadSimple, MagnifyingGlass, UserMinus,
} from '@phosphor-icons/react'
import { useConfirm } from '../hooks/useConfirm'
import { useToast } from '../toast'
import '../styles/staff.css'

type Filter = 'ALL' | AttendeeResponse['status']

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CHECKED_IN', label: 'Checked in' },
  { value: 'WAITLISTED', label: 'Waitlisted' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

type Notice = { kind: 'error'; text: string }

export default function AttendeesPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  // door staff only check people in; cancel, promote and CSV export are for the organizer
  const isOrganizer = user?.role === 'ORGANIZER'
  const [event, setEvent] = useState<EventResponse | null>(null)
  const [attendees, setAttendees] = useState<AttendeeResponse[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState<Filter>('ALL')
  const [confirm, confirmDialog] = useConfirm()
  const toast = useToast()

  const handleError = useCallback((err: unknown) => {
    if (isUnauthorized(err)) {
      navigate('/staff/login', { state: { from: `/staff/events/${id}/attendees` } })
      return
    }
    setNotice({ kind: 'error', text: err instanceof Error ? err.message : 'Something went wrong.' })
  }, [id, navigate])

  const load = useCallback(() => {
    Promise.all([api.getEvent(id), api.listAttendees(id)])
      .then(([ev, list]) => {
        setEvent(ev)
        setAttendees(list)
        setError(null)
      })
      .catch((err: Error) => {
        if (isUnauthorized(err)) {
          navigate('/staff/login', { state: { from: `/staff/events/${id}/attendees` } })
          return
        }
        setError(err instanceof ApiError && err.status === 404 ? 'This event does not exist.' : err.message)
      })
  }, [id, navigate])

  useEffect(load, [load])

  /** Runs a staff action, shows its result, then reloads the list and totals. */
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true)
    setNotice(null)
    try {
      await action()
      toast(success)
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
      load()
    }
  }

  async function cancel(a: AttendeeResponse) {
    const ok = await confirm({
      title: `Cancel ${a.fullName}'s registration?`,
      body: a.status === 'WAITLISTED'
        ? 'They leave the waitlist and everyone behind them moves up. This cannot be undone.'
        : 'Their ticket stops working and the spot opens for the waitlist. This cannot be undone.',
      confirmLabel: 'Cancel registration',
      danger: true,
    })
    if (ok) run(() => api.staffCancel(id, a.ticketCode), `Cancelled ${a.fullName}'s registration.`)
  }

  async function undo(a: AttendeeResponse) {
    const ok = await confirm({
      title: `Undo ${a.fullName}'s check-in?`,
      body: 'They go back to confirmed and their ticket can be scanned again.',
      confirmLabel: 'Undo check-in',
    })
    if (ok) run(() => api.undoCheckIn(id, a.ticketCode), `Check-in undone for ${a.fullName}.`)
  }

  async function promote() {
    setBusy(true)
    setNotice(null)
    try {
      const ticket = await api.promoteWaitlist(id)
      toast(`${ticket.fullName} moved from the waitlist to confirmed.`)
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
      load()
    }
  }

  if (error) return <p className="alert alert-error">{error}</p>
  if (!event || !attendees) return <p className="muted">Loading attendees…</p>

  const count = (status: AttendeeResponse['status']) => attendees.filter((a) => a.status === status).length
  const checkedIn = count('CHECKED_IN')
  const confirmed = count('CONFIRMED') + checkedIn
  const waitlisted = count('WAITLISTED')
  const cancelled = count('CANCELLED')
  const spotOpen = confirmed < event.capacity

  const query = search.trim().toLowerCase()
  const shown = attendees.filter((a) =>
    (filter === 'ALL' || a.status === filter)
    && (!query || a.fullName.toLowerCase().includes(query) || a.ticketCode.toLowerCase().includes(query)))
  const filterCount = (f: Filter) => (f === 'ALL' ? attendees.length : count(f))

  function clearFilters() {
    setSearch('')
    setFilter('ALL')
  }

  /** Undo / Cancel buttons, shared by the table row and the phone card. */
  function rowActions(a: AttendeeResponse) {
    return (
      <>
        {a.status === 'CHECKED_IN' && (
          <button type="button" className="button-secondary button-small" disabled={busy} onClick={() => undo(a)}>
            <ArrowCounterClockwise size={16} aria-hidden="true" /> Undo check-in
          </button>
        )}
        {isOrganizer && (a.status === 'CONFIRMED' || a.status === 'WAITLISTED') && (
          <button type="button" className="button-secondary button-small" disabled={busy} onClick={() => cancel(a)}>
            <UserMinus size={16} aria-hidden="true" /> Cancel
          </button>
        )}
      </>
    )
  }

  return (
    <div className="stack">
      <div>
        <Link to="/staff/dashboard" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Dashboard</Link>
        <h1 style={{ marginTop: 8 }}>{event.name}</h1>
        <p className="muted" style={{ margin: 0 }}>Attendee list</p>
      </div>

      <section className="card">
        <div className="totals">
          <Total label="Registered" value={`${confirmed} / ${event.capacity}`} />
          <Total label="Checked in" value={`${checkedIn} / ${confirmed}`} />
          <Total label="Waitlisted" value={waitlisted} />
          <Total label="Cancelled" value={cancelled} />
        </div>

        {waitlisted > 0 && (
          <div className="alert alert-warning" style={{ marginBottom: 16 }}>
            <p style={{ margin: isOrganizer ? '0 0 8px' : 0 }}>
              {waitlisted} on the waitlist.{' '}
              {!isOrganizer
                ? 'Only the organizer can promote people from the waitlist.'
                : spotOpen ? 'A spot is open.' : 'No spot is open: cancel a registration or raise the capacity first.'}
            </p>
            {isOrganizer && (
              <button type="button" onClick={promote} disabled={busy || !spotOpen}>
                Promote next on waitlist
              </button>
            )}
          </div>
        )}

        {notice && <p className="alert alert-error" role="alert">{notice.text}</p>}

        <div className="toolbar">
          <div className="search-field">
            <MagnifyingGlass size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search by name or ticket code"
              placeholder="Search name or ticket code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="button-secondary" onClick={load}>
              <ArrowClockwise size={18} aria-hidden="true" /> Refresh
            </button>
            {isOrganizer && (
              <button type="button" className="button-secondary" onClick={() => run(() => api.exportCsv(id), 'CSV downloaded.')}>
                <DownloadSimple size={18} aria-hidden="true" /> Export CSV
              </button>
            )}
          </div>
        </div>

        <div className="filters" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className="filter"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label} <span className="filter-count">{filterCount(f.value)}</span>
            </button>
          ))}
        </div>

        {attendees.length === 0 ? (
          <p className="muted">No one has registered yet.</p>
        ) : (
          <>
          <div className="table-wrap attendee-table">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>Ticket code</th>
                  <th>Registered</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a, i) => (
                  <tr key={a.ticketCode} className={a.status === 'CANCELLED' ? 'row-muted' : undefined}>
                    <td className="muted">{i + 1}</td>
                    <td>{a.fullName}</td>
                    <td>{a.email}</td>
                    <td className="mono">{a.mobile}</td>
                    <td className="mono ticket-cell">{a.ticketCode}</td>
                    <td className="muted">{formatDateTime(a.createdAt)}</td>
                    <td>
                      <div className="status-cell">
                        <RegistrationBadge status={a.status} />
                        <StatusDetail a={a} />
                      </div>
                    </td>
                    <td><div className="actions">{rowActions(a)}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="attendee-cards">
            {shown.map((a) => (
              <li key={a.ticketCode} className="attendee-card">
                <div className="attendee-card-top">
                  <span className="attendee-card-name">{a.fullName}</span>
                  <RegistrationBadge status={a.status} />
                </div>
                <div className="attendee-card-meta">
                  <span>{a.email}</span>
                  <span className="mono">{a.mobile}</span>
                  <StatusDetail a={a} />
                </div>
                <div className="actions">{rowActions(a)}</div>
              </li>
            ))}
          </ul>

          {shown.length === 0 && (
            <div className="no-results">
              <p><strong>No one matches</strong>{query && <> "{search}"</>}{filter !== 'ALL' && <> in {FILTERS.find((f) => f.value === filter)?.label.toLowerCase()}</>}.</p>
              <p className="muted">Check the spelling, search by ticket code instead, or show everyone.</p>
              <button type="button" className="button-secondary" onClick={clearFilters}>Clear search and filters</button>
            </div>
          )}
          </>
        )}
      </section>
      {confirmDialog}
    </div>
  )
}

function StatusDetail({ a }: { a: AttendeeResponse }) {
  const lines: string[] = []
  if (a.status === 'CHECKED_IN' && a.checkedInAt) {
    lines.push(`at ${formatTime(a.checkedInAt)}${a.checkedInBy ? ` by ${a.checkedInBy}` : ''}`)
  }
  if (a.status === 'WAITLISTED' && a.waitlistPosition) lines.push(`#${a.waitlistPosition} on waitlist`)
  if (a.status === 'CANCELLED' && a.cancelledAt) lines.push(`on ${formatDateTime(a.cancelledAt)}`)
  if (a.checkInUndoneAt) {
    lines.push(`check-in undone ${formatDateTime(a.checkInUndoneAt)}${a.checkInUndoneBy ? ` by ${a.checkInUndoneBy}` : ''}`)
  }
  if (lines.length === 0) return null
  return <span className="muted status-detail">{lines.join(' · ')}</span>
}

function Total({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="total">
      <span className="total-label">{label}</span>
      <span className="total-value">{value}</span>
    </div>
  )
}
