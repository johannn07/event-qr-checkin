import type { EventStatus, RegistrationStatus } from '../api'

const REGISTRATION: Record<RegistrationStatus, { label: string; className: string }> = {
  CONFIRMED: { label: 'Confirmed', className: 'badge-neutral' },
  CHECKED_IN: { label: 'Checked in', className: 'badge-success' },
  WAITLISTED: { label: 'Waitlisted', className: 'badge-warning' },
  CANCELLED: { label: 'Cancelled', className: 'badge-error' },
}

const EVENT: Record<EventStatus, { label: string; className: string }> = {
  DRAFT: { label: 'Draft', className: 'badge-warning' },
  PUBLISHED: { label: 'Published', className: 'badge-success' },
  CLOSED: { label: 'Closed', className: 'badge-neutral' },
}

export function RegistrationBadge({ status }: { status: RegistrationStatus }) {
  const { label, className } = REGISTRATION[status]
  return <span className={`badge ${className}`}>{label}</span>
}

export function EventStatusBadge({ status }: { status: EventStatus }) {
  const { label, className } = EVENT[status]
  return <span className={`badge ${className}`}>{label}</span>
}
