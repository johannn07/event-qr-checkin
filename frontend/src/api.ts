// Types mirror the backend DTOs in com.johannn07.checkin.dto

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED'
/** Only CONFIRMED and CHECKED_IN count toward capacity */
export type RegistrationStatus = 'CONFIRMED' | 'CHECKED_IN' | 'WAITLISTED' | 'CANCELLED'

export type EventResponse = {
  id: number
  name: string
  description: string | null
  venue: string | null
  startsAt: string
  endsAt: string | null
  capacity: number
  status: EventStatus
  /** confirmed + checked in */
  registered: number
  spotsLeft: number
  waitlisted: number
  /** end time (or start time) has passed; registration is closed */
  ended: boolean
  /** staff can check people in today (event day, Manila time) */
  checkinOpen: boolean
}

export type TicketResponse = {
  ticketCode: string
  fullName: string
  eventId: number
  eventName: string
  venue: string | null
  startsAt: string
  endsAt: string | null
  status: RegistrationStatus
  /** 1-based, only while WAITLISTED */
  waitlistPosition: number | null
  checkedInAt: string | null
}

export type AttendeeResponse = {
  fullName: string
  email: string
  mobile: string
  ticketCode: string
  status: RegistrationStatus
  waitlistPosition: number | null
  checkedInAt: string | null
  checkedInBy: string | null
  checkInUndoneAt: string | null
  checkInUndoneBy: string | null
  cancelledAt: string | null
  createdAt: string
}

/** Staff view of one event. confirmed = confirmed + checked in; noShows is null until the event starts. */
export type DashboardEventResponse = {
  id: number
  name: string
  venue: string | null
  startsAt: string
  endsAt: string | null
  status: EventStatus
  capacity: number
  confirmed: number
  checkedIn: number
  waitlisted: number
  cancelled: number
  noShows: number | null
  started: boolean
  ended: boolean
  checkinOpen: boolean
}

export type AuditAction =
  | 'EVENT_CREATED'
  | 'EVENT_UPDATED'
  | 'REGISTRATION_CANCELLED'
  | 'WAITLIST_PROMOTED'
  | 'CHECKED_IN'
  | 'CHECK_IN_UNDONE'
  | 'STAFF_CREATED'

/** One audit log row; actor is null when the attendee cancelled their own ticket. */
export type AuditLogResponse = {
  id: number
  createdAt: string
  actor: string | null
  actorRole: 'ORGANIZER' | 'STAFF' | null
  action: AuditAction
  eventId: number | null
  eventName: string | null
  targetId: number | null
  details: string | null
}

export type StaffUserResponse = {
  id: number
  username: string
  name: string
  role: 'ORGANIZER' | 'STAFF'
  createdAt: string
}

export type StaffUserRequest = {
  username: string
  name: string
  password: string
  role: 'ORGANIZER' | 'STAFF'
}

export type MeResponse = {
  username: string
  role: 'ORGANIZER' | 'STAFF'
}

export type RegisterRequest = {
  fullName: string
  email: string
  mobile: string
  /** join the waitlist if the event is full */
  waitlist?: boolean
}

export type EventRequest = {
  name: string
  description: string | null
  venue: string | null
  startsAt: string
  endsAt: string
  capacity: number
  status: EventStatus
}

// Empty in dev (Vite proxies /api). In production set VITE_API_BASE_URL to the Render URL.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

/** Thrown for any non-2xx response; `status` lets pages react to 401/404/409/429. */
export class ApiError extends Error {
  status: number
  /** seconds to wait, from the Retry-After header of a 429 */
  retryAfter: number | null

  constructor(status: number, message: string, retryAfter: number | null = null) {
    super(message)
    this.status = status
    this.retryAfter = retryAfter
  }
}

/** True when the server rate-limited this device (429 Too Many Requests). */
export function isRateLimited(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status === 429
}

/** True when a staff-only call failed because the session expired. */
export function isUnauthorized(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(BASE_URL + path, {
    ...init,
    credentials: 'include', // send the JSESSIONID session cookie
  })

  if (!res.ok) {
    // Spring's error body looks like { status, error, message, path }
    let message = res.statusText || 'Request failed'
    try {
      const body = await res.json()
      if (body?.message) message = body.message
    } catch {
      // empty body (e.g. 401 from the security entry point)
    }
    const retryAfter = Number(res.headers.get('retry-after'))
    throw new ApiError(res.status, message, retryAfter > 0 ? retryAfter : null)
  }
  return res
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await send(path, init)
  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T
  }
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

function sendJson<T>(method: 'POST' | 'PUT', path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function postJson<T>(path: string, body: unknown = {}): Promise<T> {
  return sendJson<T>('POST', path, body)
}

/** Downloads a file from the API (with the session cookie) and saves it under the server's filename. */
async function download(path: string, fallbackName: string): Promise<void> {
  const res = await send(path)
  const disposition = res.headers.get('content-disposition') ?? ''
  const name = disposition.match(/filename="?([^";]+)"?/)?.[1] ?? fallbackName
  const url = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const api = {
  listEvents: () => request<EventResponse[]>('/api/events'),
  getEvent: (id: string) => request<EventResponse>(`/api/events/${id}`),
  createEvent: (body: EventRequest) => postJson<EventResponse>('/api/events', body),
  updateEvent: (id: number | string, body: EventRequest) => sendJson<EventResponse>('PUT', `/api/events/${id}`, body),
  dashboard: () => request<DashboardEventResponse[]>('/api/dashboard'),
  dashboardEvent: (id: number | string) => request<DashboardEventResponse>(`/api/dashboard/events/${id}`),

  register: (eventId: string, body: RegisterRequest) =>
    postJson<TicketResponse>(`/api/events/${eventId}/registrations`, body),
  // code + email must match; anything else is a 404 "Ticket not found"
  lookupTicket: (ticketCode: string, email: string) =>
    postJson<TicketResponse>('/api/tickets/lookup', { ticketCode, email }),
  cancelTicket: (ticketCode: string, email: string) =>
    postJson<TicketResponse>('/api/tickets/cancel', { ticketCode, email }),
  listAttendees: (eventId: string) =>
    request<AttendeeResponse[]>(`/api/events/${eventId}/registrations`),
  staffCancel: (eventId: number | string, ticketCode: string) =>
    postJson<TicketResponse>(`/api/events/${eventId}/registrations/${encodeURIComponent(ticketCode)}/cancel`),
  promoteWaitlist: (eventId: number | string) =>
    postJson<TicketResponse>(`/api/events/${eventId}/waitlist/promote`),
  exportCsv: (eventId: number | string) =>
    download(`/api/events/${eventId}/registrations/export`, `event-${eventId}-attendees.csv`),

  // 409 = already checked in; 422 = waitlisted or cancelled; 404 = invalid ticket
  checkIn: (eventId: number, ticketCode: string) =>
    postJson<TicketResponse>('/api/checkin', { eventId, ticketCode }),
  undoCheckIn: (eventId: number | string, ticketCode: string) =>
    postJson<TicketResponse>('/api/checkin/undo', { eventId: Number(eventId), ticketCode }),

  // organizer only
  auditLogs: (eventId?: number) =>
    request<AuditLogResponse[]>(`/api/audit-logs?limit=300${eventId ? `&eventId=${eventId}` : ''}`),
  staffUsers: () => request<StaffUserResponse[]>('/api/staff-users'),
  createStaffUser: (body: StaffUserRequest) => postJson<StaffUserResponse>('/api/staff-users', body),

  // Spring Security formLogin expects form fields, not JSON
  login: (username: string, password: string) =>
    request<void>('/api/auth/login', {
      method: 'POST',
      body: new URLSearchParams({ username, password }),
    }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  me: () => request<MeResponse>('/api/auth/me'),
}
