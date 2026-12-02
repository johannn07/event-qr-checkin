// Types mirror the backend DTOs in com.johannn07.checkin.dto

export type EventResponse = {
  id: number
  name: string
  description: string | null
  venue: string | null
  startsAt: string
  endsAt: string | null
  capacity: number
  registered: number
  spotsLeft: number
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
  checkedInAt: string | null
}

export type AttendeeResponse = {
  fullName: string
  email: string
  mobile: string
  ticketCode: string
  checkedInAt: string | null
  createdAt: string
}

export type MeResponse = {
  username: string
  role: 'ORGANIZER' | 'STAFF'
}

export type RegisterRequest = {
  fullName: string
  email: string
  mobile: string
}

export type CreateEventRequest = {
  name: string
  description: string | null
  venue: string | null
  startsAt: string
  endsAt: string | null
  capacity: number
}

// Empty in dev (Vite proxies /api). In production set VITE_API_BASE_URL to the Render URL.
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

/** Thrown for any non-2xx response; `status` lets pages react to 401/404/409. */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** True when a staff-only call failed because the session expired. */
export function isUnauthorized(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    throw new ApiError(res.status, message)
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T
  }
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export const api = {
  listEvents: () => request<EventResponse[]>('/api/events'),
  getEvent: (id: string) => request<EventResponse>(`/api/events/${id}`),
  createEvent: (body: CreateEventRequest) => postJson<EventResponse>('/api/events', body),

  register: (eventId: string, body: RegisterRequest) =>
    postJson<TicketResponse>(`/api/events/${eventId}/registrations`, body),
  // code + email must match; anything else is a 404 "Ticket not found"
  lookupTicket: (ticketCode: string, email: string) =>
    postJson<TicketResponse>('/api/tickets/lookup', { ticketCode, email }),
  listAttendees: (eventId: string) =>
    request<AttendeeResponse[]>(`/api/events/${eventId}/registrations`),

  checkIn: (eventId: number, ticketCode: string) =>
    postJson<TicketResponse>('/api/checkin', { eventId, ticketCode }),

  // Spring Security formLogin expects form fields, not JSON
  login: (username: string, password: string) =>
    request<void>('/api/auth/login', {
      method: 'POST',
      body: new URLSearchParams({ username, password }),
    }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  me: () => request<MeResponse>('/api/auth/me'),
}
